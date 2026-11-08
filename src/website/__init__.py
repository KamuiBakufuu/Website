from .pdfToText import pdf_to_images, convert_image_to_base64, base64_to_text
from flask import Flask, request, render_template

app = Flask(__name__)
@app.route("/")         # <-- URL bei welcher der Code auasgeführt wird
def hello_world():
    return "<p>Hello World!</p>"        # <-- Was der Server zurückgibt

def main() -> None:
    print("Starting Flask development server via uv...")
    app.run(debug=True, host="127.0.0.1", port=5000)