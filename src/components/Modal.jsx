export default function Modal({ title, children, onCancel, onSave }) {
  return (
    <div className="modal-overlay">
      <div className="modal">
        <h3>{title}</h3>
        {children}
        <div className="modal-actions">
          <button className="cancel" onClick={onCancel}>Cancel</button>
          {onSave && <button className="save" onClick={onSave}>Save</button>}
        </div>
      </div>
    </div>
  );
}
