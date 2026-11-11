from .pdfToText import pdf_to_images, convert_image_to_base64, base64_to_text
from flask import Flask, request, render_template, redirect, url_for
from werkzeug.utils import secure_filename
import os

app = Flask(__name__)

SAVE_FOLDER = "sample_data/saves"
UPLOAD_FOLDER = "sample_data/uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(SAVE_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['SAVE_FOLDER'] = SAVE_FOLDER

@app.route("/", methods=["GET", "POST"])
def index():
    results = []
    base64_strings = []
    if request.method == "POST":
        if "pdf_file" not in request.files:
            return redirect(redirect.url)

        file = request.files['pdf_file']

        if file.filename == "":
            return redirect(redirect.url)

        if file:
            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)

            # OCR PIPELINE
            pix_list = pdf_to_images(filepath, SAVE_FOLDER)
            for image in pix_list:          # image is as sublist in the list pix_list
                base64_string = convert_image_to_base64(image[0])
                base64_strings.append(base64_string)

            response_text_list = base64_to_text(base64_strings)
            print("==============OCR RESPONSE============")
            for response in response_text_list:
                print(response)

    return render_template("index.html", results=results)

@app.route("/auth", methods=["GET", "POST"])
def auth_page():
    return render_template("auth.html")

@app.route("/map", methods=["GET", "POST"])
def map_page():
    return render_template("map.html")

@app.route("/profile", methods=["GET", "POST"])
def profile_page():
    return render_template("profile.html")

@app.route("/settings", methods=["GET", "POST"])
def settings_page():
    return render_template("settings.html")

@app.route("/training", methods=["GET", "POST"])
def training_page():
    results = []
    base64_strings = []
    if request.method == "POST":
        if "training_file" not in request.files:
            return redirect(redirect.url)

        file = request.files['training_file']

        if file.filename == "":
            return redirect(redirect.url)

        if file:
            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)

            # OCR PIPELINE
            pix_list = pdf_to_images(filepath, SAVE_FOLDER)
            for image in pix_list:          # image is as sublist in the list pix_list
                base64_string = convert_image_to_base64(image[0])
                base64_strings.append(base64_string)

            response_text_list = base64_to_text(base64_strings)
            print("==============OCR RESPONSE============")
            for response in response_text_list:
                print(response)
    return render_template("training.html")

    
# @app.route("/", methods=["GET", "POST"])         # <-- URL bei welcher der Code auasgeführt wird
# def gfg():
#     if request.method == "POST":
#         file = request.form.get("traing_file")
#         split_tup = os.path.splitext(file)
#         print(split_tup[0])
#         print(split_tup[1])
#         return "<p>Hello World</p>"
#     return "<p>Bye World</p>"

def main() -> None:
    print("Starting Flask development server via uv...")
    app.run(debug=True, host="127.0.0.1", port=5000)