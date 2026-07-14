import React, { useState, useEffect } from 'react';
import { Folder, ArrowLeft, Calendar, FileText, Download, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import UploadButton from '../UploadButton';
import NeumorphicConfirmModal from '../NeumorphicConfirmModal';

export default function FolderView({ session }) {
  const [records, setRecords] = useState([]);
  const [activeFolder, setActiveFolder] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    fetchRecords();
  }, []);

  const fetchRecords = async () => {
    const { data } = await supabase.from('medical_records').select('*').order('record_date', { ascending: false });
    if (data) setRecords(data);
  };

  const handleDownload = async (record) => {
    try {
      const filePath = record.extracted_data?.filePath;
      if (!filePath) {
        alert("No associated physical file found for this record.");
        return;
      }
      const { downloadFile } = await import('../../lib/supabaseClient');
      const blob = await downloadFile(filePath);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = record.title;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (err) {
      console.error("Download failed:", err);
      alert("Failed to download file: " + err.message);
    }
  };

  const handleDeleteClick = (record) => {
    setDeleteTarget(record);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const recordId = deleteTarget.id;
    const filePath = deleteTarget.extracted_data?.filePath;

    try {
      // 1. Delete database record
      const { error: dbError } = await supabase
        .from('medical_records')
        .delete()
        .eq('id', recordId);

      if (dbError) throw dbError;

      // 2. Delete storage file if exists
      if (filePath) {
        const { error: storageError } = await supabase.storage
          .from('medisync-files')
          .remove([filePath]);
        if (storageError) {
          console.warn("Storage deletion warning/error:", storageError);
        }
      }

      setDeleteTarget(null);
      fetchRecords();
      alert("Record permanently deleted.");
    } catch (err) {
      console.error("Deletion failed:", err);
      alert("Failed to delete record: " + err.message);
    }
  };

  // Group by document type
  const folders = records.reduce((acc, record) => {
    const type = record.extracted_data?.documentType || 'Uncategorized';
    if (!acc[type]) acc[type] = [];
    acc[type].push(record);
    return acc;
  }, {});

  if (activeFolder) {
    return (
      <div className="dashboard-view folder-view">
        <div className="view-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button className="btn-outline" onClick={() => setActiveFolder(null)}>
              <ArrowLeft size={18}/> Back
            </button>
            <h2>{activeFolder}</h2>
          </div>
          <UploadButton session={session} onUploadComplete={fetchRecords} />
        </div>
        
        <div className="folder-contents-list">
          {folders[activeFolder].map(record => (
            <div key={record.id} className="document-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div className="doc-icon"><FileText size={24}/></div>
                <div className="doc-info">
                  <h3>{record.title}</h3>
                  <p><Calendar size={14}/> {record.record_date}</p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.8rem' }}>
                {record.extracted_data?.filePath ? (
                  <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', margin: 0 }} onClick={() => handleDownload(record)}>
                    <Download size={14}/> Download
                  </button>
                ) : (
                  <span className="text-muted" style={{ fontSize: '0.85rem', alignSelf: 'center' }}>No source file</span>
                )}
                <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem', margin: 0, borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171' }} onClick={() => handleDeleteClick(record)}>
                  <Trash2 size={14}/> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
        <NeumorphicConfirmModal 
          isOpen={deleteTarget !== null}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Confirm Deletion"
          message={`Are you sure you want to permanently delete "${deleteTarget?.title}"? This will delete the structured medical values and any associated file from storage.`}
        />
      </div>
    );
  }

  return (
    <div className="dashboard-view folder-view">
      <div className="view-header">
        <h2>Document Folders</h2>
        <UploadButton session={session} onUploadComplete={fetchRecords} />
      </div>
      <div className="folder-grid">
        {Object.keys(folders).map(type => (
          <div key={type} className="folder-card" onClick={() => setActiveFolder(type)}>
            <div className="folder-icon"><Folder size={32} /></div>
            <h3>{type}</h3>
            <p>{folders[type].length} documents</p>
          </div>
        ))}
        {records.length === 0 && <p className="empty-state">No records found.</p>}
      </div>
    </div>
  );
}
