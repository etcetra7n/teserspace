# main.py
import time
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import HTTPException
from pydantic import BaseModel
from google.cloud import firestore

app = FastAPI()
db = firestore.Client()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://teserspace.web.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PostRequest(BaseModel):
    index: str
    color: str
    virtual_id: str

@app.post("/post")
def post(data: PostRequest):
    user_doc_ref = db.collection("users").document(data.virtual_id)
    doc = user_doc_ref.get()
    
    if doc.exists:
        last_placed = doc.to_dict().get("pixels_placed", 0)
        if time.time() - last_placed < 24 * 60 * 60:
            raise HTTPException(429, detail={"nextAvailable": 24 * 60 * 60 - (time.time() - last_placed)})
        user_doc_ref.update({"pixels_placed": time.time()})
    else:
        user_doc_ref.set({"pixels_placed": time.time()})

    doc_ref = db.collection("canvas").document("doc1")
    print(data.index)
    doc_ref.update({
        f"data.{data.index}": data.color
    })
    return {
        "text": "success",
    }

@app.get("/fetch")
def fetch():
    doc_ref = db.collection("canvas").document("doc1")
    doc = doc_ref.get()
    return {
        "data": doc.to_dict().get("data", {})
    }
'''
@app.get('/reset')
def reset():
    data = {}
    for i in range(128):
        for j in range(80):
            data[f"{i}_{j}"] = "000000"
    doc_ref = db.collection("canvas").document("doc1")
    doc_ref.set({"data": data})
    return {
        "text": "canvas reset",
    }
'''