def main() -> None:
    print("Hello from website!")
    with open("src/website/pdfToText.py") as file:
        exec(file.read())