import { useId } from 'react'
import { CheckCircle2, Download, FileSpreadsheet, Share, X } from 'lucide-react'
import { formatBytes } from '../lib/format'
import { Sheet } from './Sheet'

export interface ExcelFilePayload {
  blob: Blob
  filename: string
}

interface ExportReadySheetProps {
  file: ExcelFilePayload
  url: string
  shareSupported: boolean
  sharing: boolean
  onShare: () => void
  onClose: () => void
}

const SHEETS = ['Resumen', 'Movimientos', 'Uber Moto', 'Mensual', 'Categorías']

/**
 * En iPhone, generar el Excel y compartirlo en el mismo toque no es confiable
 * (el gesto del usuario expira mientras se genera). Por eso primero preparamos
 * el archivo y aquí el usuario pulsa Compartir/Guardar, un gesto directo.
 */
export function ExportReadySheet({
  file,
  url,
  shareSupported,
  sharing,
  onShare,
  onClose,
}: ExportReadySheetProps) {
  const titleId = useId()
  return (
    <Sheet onClose={onClose} labelledBy={titleId} className="export-ready-sheet">
      <div className="sheet-head">
        <div>
          <p className="sheet-kicker">Exportación</p>
          <h2 id={titleId} className="sheet-title">
            Tu Excel está listo
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar" data-autofocus>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="sheet-body export-ready-body">
        <div className="export-file-card">
          <span className="export-file-icon" aria-hidden="true">
            <FileSpreadsheet size={28} />
          </span>
          <div className="export-file-info">
            <strong>{file.filename}</strong>
            <span>
              {formatBytes(file.blob.size)} · 5 hojas · Excel (.xlsx)
            </span>
          </div>
          <CheckCircle2 size={22} className="export-file-check" aria-hidden="true" />
        </div>

        <div className="export-sheets" aria-label="Hojas incluidas">
          {SHEETS.map((s) => (
            <span key={s} className="export-sheet-chip">
              {s}
            </span>
          ))}
        </div>

        <p className="export-help">
          {shareSupported
            ? 'Toca “Compartir y guardar” y elige Archivos, Correo, WhatsApp o la app donde quieras guardarlo. También puedes descargarlo directamente.'
            : 'Toca “Descargar Excel” para guardar el archivo en tu iPhone. Si tu navegador lo permite, también aparecerá la opción de compartir.'}
        </p>

        <div className="export-actions">
          {shareSupported ? (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={onShare}
              disabled={sharing}
            >
              <Share size={18} aria-hidden="true" />
              {sharing ? 'Abriendo opciones…' : 'Compartir y guardar'}
            </button>
          ) : null}
          <a
            className={`btn ${shareSupported ? 'btn-secondary' : 'btn-primary'} btn-lg`}
            href={url || undefined}
            download={file.filename}
            aria-disabled={!url}
          >
            <Download size={18} aria-hidden="true" />
            Descargar Excel
          </a>
        </div>
        <p className="export-footnote">
          El archivo se genera en tu iPhone: tus datos no se envían a ningún servidor.
        </p>
      </div>
    </Sheet>
  )
}
