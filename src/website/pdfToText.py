import os, sys
from hand2text.main import main

print("Gib den Pfad der Datei an: ")
filePath = input()
print("Name der neuen Datei: ")
new_file_name = input()
txt_output_folder = "/home/leana/Nextcloud/Schule/FPI/13.1/Website/Text/Text Output"
new_file_path = f"{txt_output_folder}/{new_file_name}"
text = None

def extract_text_from_pdf(pdfPath, out_txt_path):
    if "OPENAI_API_KEY" not in os.environ:
        print("Fehler: Bitte setze zerst die Umgebungsvariable OPENAI_API_KEY!")
        sys.exit(1)

    if not os.path.exists(pdfPath):
        print(f"Fehler: Die Datei '{pdfPath}' wurde nicht gefunden.")
        sys.exit(1)

    print(f"Starte Textextraktion für '{pdfPath}")
    print("Sende Daten an die API...")

    try:
        main(pdf_path=pdfPath, output_txt_folder=out_txt_path)

        print("\n=== ERFOLG ===")
        print(f"Text gespeichert in '{txt_output_folder}'")
    except Exception as e:
        print(f"\nEin Fehler ist aufgetreten: {e}")

extract_text_from_pdf(filePath, new_file_path)