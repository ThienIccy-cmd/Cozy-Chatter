import { TriangleAlert } from "lucide-react";
import Modal from "../modals/Modal";
import "./ConfirmDialog.css";

// Centered confirmation. The safe option (cancel) gets focus first.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  icon: Icon = TriangleAlert,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal label={title} role="alertdialog" width={360} showClose={false} className="confirm" onClose={onCancel}>
      <div className="confirm__icon">
        <Icon size={24} strokeWidth={1.6} />
      </div>
      <h2 className="confirm__title">{title}</h2>
      <p className="confirm__message">{message}</p>

      <div className="confirm__actions">
        <button className="ui-btn ui-btn--secondary" type="button" data-autofocus onClick={onCancel}>
          Hủy
        </button>
        <button className="ui-btn ui-btn--danger" type="button" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
