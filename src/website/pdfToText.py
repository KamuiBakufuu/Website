import os, sys, pymupdf, base64
from openai import OpenAI
from PIL import Image

# Turn pdf into seperate images
filePath = "sample_data/physik-1.pdf"
saveFolder = "sample_data/pdf_to_image/"
base64_image_list = []
pix_list = []

os.makedirs(saveFolder, exist_ok=True)

client = OpenAI(
    base_url="http://127.0.0.1:11434/v1",
    api_key="ollama",
)

def pdf_to_images(path_to_file, save_location):
    doc = pymupdf.open(path_to_file)
    for i, page in enumerate(doc):
        pix = page.get_pixmap(dpi=200)
        pix.save(f"{save_location}page-{i+1}.png")      # for debug purposes images are saved
        pix_list.append([f"{save_location}page-{i+1}.png", pix])
    doc.close()
    return pix_list

# Image to base64 string
def convert_image_to_base64(image_path):
    try:
        with open(image_path, "rb") as image_file:
            base64_encoded_image = base64.b64encode(image_file.read())
        base64_string = base64_encoded_image.decode("utf-8")
        return base64_string

    except FileNotFoundError:
        print(f"File not found {image_path}")
        return None

    except Exception as e:
        print(f"An error occurred {e}")
        return None

# list of base64 strings to list of text
def base64_to_text(base64_list):
    # for file_number, file_entry in enumerate(os.scandir(saveFolder)):
    #     # filter out non-images first
    #     if (file_entry.is_file() and file_entry.name.endswith(".png")):
    #         base64_image = convert_image_to_base64(file_entry.path)
    #         base64_image_list.append(base64_image)
    response_list =  []

    for base64_image in base64_list:
        response = client.chat.completions.create(
            model="glm-ocr",
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image_url",
                            "image_url": f"data:image/png;base64,{base64_image}"
                        },
                    ],
                }
            ],
        )
        response_list.append(response)

    print("===========OCR RESPONSE================")
    print(response)