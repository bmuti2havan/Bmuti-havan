#!/usr/bin/env python3
"""PDF talimnamelerindeki tablo/cetvel başlıklarını tarar, uygulamada karşılığı
görünmeyenleri 'öneri' olarak listeler. Hiçbir şey yayınlamaz: çıktı yalnızca
tests/oneriler.md dosyasına yazılır ve kullanıcı incelemeden birleştirilmez.

Kullanım:  python3 tools/pdf-oneri.py            (repo kökünden)
Gereken:   pdftotext (poppler-utils)

Not: Eşleştirme sezgiseldir. Bir başlık 'var' görünebilir ama kısmen eksik olabilir;
'yok' görünenler ise doğrudan incelenmesi gereken adaylardır.
"""
import re, subprocess, pathlib, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
PDFLER = sorted(ROOT.glob('talimname_*.pdf'))
APP = (ROOT / 'index.html').read_text(encoding='utf-8')
CIKTI = ROOT / 'tests' / 'oneriler.md'
BASLIK = re.compile(r'^\s*(Çizelge|Cetvel)\s+(\d+-\d+)\s*$')

def norm(s):
    return unicodedata.normalize('NFC', s).lower()

def tara(pdf):
    metin = subprocess.run(['pdftotext', '-layout', str(pdf), '-'],
                           capture_output=True, text=True, check=True).stdout
    sonuc, satirlar = [], metin.split('\n')
    for i, ln in enumerate(satirlar):
        m = BASLIK.match(ln)
        if not m:
            continue
        # Başlık, cetvelin adı genellikle bir sonraki satırda: "Cetvel-D." gibi
        ad = ''
        for j in range(i + 1, min(i + 4, len(satirlar))):
            if satirlar[j].strip():
                ad = satirlar[j].strip().rstrip('.'); break
        sonuc.append((m.group(1), m.group(2), ad))
    return sonuc

def var_mi(tur, no, ad):
    # Uygulamada aynı numara ve aynı ad geçiyorsa 'var' say (sezgisel).
    if not ad:
        return None
    return norm(ad) in norm(APP)

def main():
    if not PDFLER:
        print('talimname_*.pdf bulunamadı'); return 1
    satirlar = ['# PDF öneri listesi (otomatik, incelenmedi)', '',
                'Bu liste sezgiseldir. Yalnızca "yok" olanlar öneri adayıdır.', '']
    toplam = 0
    for pdf in PDFLER:
        kayitlar = tara(pdf)
        satirlar.append(f'## {pdf.name} ({len(kayitlar)} başlık)')
        satirlar.append('')
        for tur, no, ad in kayitlar:
            durum = var_mi(tur, no, ad)
            if durum is False:
                satirlar.append(f'- YOK: {tur} {no} — {ad or "(ad bulunamadı)"}')
                toplam += 1
        satirlar.append('')
    satirlar.insert(3, f'Toplam öneri adayı: {toplam}\n')
    CIKTI.write_text('\n'.join(satirlar), encoding='utf-8')
    print(f'{toplam} aday yazıldı: {CIKTI.relative_to(ROOT)}')
    return 0

if __name__ == '__main__':
    sys.exit(main())
