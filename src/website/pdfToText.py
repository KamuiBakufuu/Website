import os, sys, pymupdf, base64
from openai import OpenAI
from PIL import Image

client = OpenAI(
    base_url="https://ai.strawbase.net/v1",
    api_key="sk_gom_8W2-i8gferoR145cWNUR9EvejKoGn2E6b9hPNjed9e4",
)

def pdf_to_images(path_to_file, save_location):
    pix_list = []
    os.makedirs(save_location, exist_ok=True)
    doc = pymupdf.open(path_to_file)
    for i, page in enumerate(doc):
        pix = page.get_pixmap(dpi=200)
        pix.save(f"{save_location}/page-{i+1}.png")      # for debug purposes images are saved
        pix_list.append([f"{save_location}/page-{i+1}.png", pix])
    doc.close()
    print("Pictures created")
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
    response_list =  []

    print("It is thinking hard right now...")
    for base64_image in base64_list:
        response = client.chat.completions.create(
            model="z-ai/glm-ocr",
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
        extracted_text = response.choices[0].message.content
        response_list.append(extracted_text)

    print("===========OCR RESPONSE================")
    for i in response_list:
        print(i)

    return response_list