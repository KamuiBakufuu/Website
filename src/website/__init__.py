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

            results = base64_to_text(base64_strings)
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

@app.route("/training", methods=["GET"])
def training_page():
    return render_template("training.html")

@app.route("/api/file_upload", methods=["POST"])
def file_upload():
    results = []
    base64_strings = []
    if "training_file" not in request.files:
        return "No file submitted.", 400

    file = request.files['training_file']

    if file.filename == "":
        return "File name is empty.", 400

    if file:
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)

        # OCR PIPELINE
        pix_list = pdf_to_images(filepath, SAVE_FOLDER)
        for image in pix_list:          # image is as sublist in the list pix_list
            base64_string = convert_image_to_base64(image[0])
            base64_strings.append(base64_string)

        results = base64_to_text(base64_strings)
        return results

@app.route("/api/choose_subject", methods=["POST"])
def choose_subject():
    subject = request.form["subject"]
    print(subject)
    return subject

# def get_tasks():
#     if request.method == "POST":
#         subject = request.form.get("subject")
#         print(subject)
#     return render_template("training.html")

def main() -> None:
    print("Starting Flask development server via uv...")
    app.run(debug=True, host="127.0.0.1", port=5000)