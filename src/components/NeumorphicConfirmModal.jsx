import React from 'react';
import './NeumorphicConfirmModal.css';

export default function NeumorphicConfirmModal({ isOpen, onClose, onConfirm, title, message }) {
  if (!isOpen) return null;

  return (
    <div className="neumorphic-modal-overlay">
      <div className="neumorphic-modal-content">
        <h3 className="neumorphic-modal-title">{title}</h3>
        <p className="neumorphic-modal-message">{message}</p>
        <div className="neumorphic-modal-actions">
          <button className="neumorphic-btn neumorphic-btn-cancel" onClick={onClose}>
            Cancel
          </button>
          <button className="neumorphic-btn neumorphic-btn-confirm" onClick={onConfirm}>
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
}
