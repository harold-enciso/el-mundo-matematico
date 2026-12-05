import { useState, useEffect, useRef } from "react";
import { useToast } from "../../context/useToast";
import "./DragAndDropUpload.css";
import PdfPreview from "./PdfPreview";

function obtenerTextoZona(dragOver, file) {
  if (dragOver) {
    return "Suelta el archivo aquí...";
  }
  if (file) {
    return `Archivo seleccionado: ${file.name}`;
  }
  return "Arrastra un archivo o haz click para seleccionar";
}

export default function DragAndDropUpload({ onFileSelect, file }) {
  const { showToast } = useToast();
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }

    if (file.type.startsWith("image/")) {
      const objectUrl = URL.createObjectURL(file);
      setPreview(objectUrl);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    }

    setPreview(file.name);
    return undefined;
  }, [file]);

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (file) return;

    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    if (files.length > 1) {
      showToast("Solo puedes subir un archivo a la vez.", "warning");
      return;
    }

    onFileSelect(files[0]);
  };

  const handleInputChange = (e) => {
    const seleccionado = e.target.files?.[0];
    if (seleccionado) {
      onFileSelect(seleccionado);
    }
  };

  const esImagen = Boolean(preview && file?.type.startsWith("image/"));
  const esPdf = Boolean(preview && file?.type === "application/pdf");

  return (
    <>
      <button
        type="button"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={dragOver ? "drag-file-zone drag-over" : "drag-file-zone"}
        onClick={() => inputRef.current?.click()}
      >
        <p>{obtenerTextoZona(dragOver, file)}</p>

        {esImagen && (
          <img
            src={preview}
            alt="Vista previa del archivo"
            className="drag-image-preview"
          />
        )}
        {esPdf && <PdfPreview file={file} />}
      </button>

      <input
        ref={inputRef}
        type="file"
        className="drag-file-input"
        onChange={handleInputChange}
      />
    </>
  );
}