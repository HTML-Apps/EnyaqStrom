# KI-Modell zum Freistellen (Themen-Bilder, src/47)

`isnet-q8.onnx` = IS-Net „general use“ (X. Qin et al., *Highly Accurate Dichotomous Image Segmentation*, ECCV 2022,
Gewichte: github.com/xuebinqin/DIS, Lizenz Apache-2.0), ONNX-Export aus dem Projekt rembg (MIT),
hier dynamisch auf uint8 quantisiert (`onnxruntime.quantization.quantize_dynamic`, QUInt8) → ~44 MB.

Wird nur beim Hochladen eines eigenen Themen-Bilds geladen und im Cache Storage `ki-modell` abgelegt.
