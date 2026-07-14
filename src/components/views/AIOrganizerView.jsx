import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, FileText, Activity, AlertCircle, Save, ScanLine, CheckCircle, MessageCircle, Send, X, Download, Trash2 } from 'lucide-react';
import { extractDocumentData, chatWithRecords } from '../../lib/aiService';
import { supabase } from '../../lib/supabaseClient';
import BorderGlow from '../BorderGlow';
import ClickSpark from '../ClickSpark';
import NeumorphicConfirmModal from '../NeumorphicConfirmModal';
import mammoth from 'mammoth';

export default function AIOrganizerView({ session }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [extractedData, setExtractedData] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [docxHtml, setDocxHtml] = useState('');
  const fileInputRef = useRef(null);

  // Vault Tab State
  const [activeSubTab, setActiveSubTab] = useState('scanner'); // 'scanner' or 'vault'
  const [vaultRecords, setVaultRecords] = useState([]);
  const [loadingVault, setLoadingVault] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (activeSubTab === 'vault') {
      fetchVaultRecords();
    }
  }, [activeSubTab]);

  const fetchVaultRecords = async () => {
    setLoadingVault(true);
    try {
      const { data, error } = await supabase
        .from('medical_records')
        .select('*')
        .order('record_date', { ascending: false });
      if (!error && data) {
        setVaultRecords(data);
      }
    } catch (err) {
      console.error("Error fetching vault:", err);
    } finally {
      setLoadingVault(false);
    }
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
      fetchVaultRecords();
      alert("Record permanently deleted.");
    } catch (err) {
      console.error("Deletion failed:", err);
      alert("Failed to delete record: " + err.message);
    }
  };

  // Inline Chat State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([{ role: 'assistant', content: 'Ask me anything about this report or compare it with past ones!' }]);
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatMessagesEndRef = useRef(null);

  const scrollToBottom = () => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isChatOpen) scrollToBottom();
  }, [chatMessages, isChatOpen]);

  const formatMessage = (text) => {
    return text.split('\n').map((line, i) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <React.Fragment key={i}>
          {parts.map((part, j) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={j} style={{ color: '#fbbf24' }}>{part.slice(2, -2)}</strong>;
            }
            return part;
          })}
          {i !== text.split('\n').length - 1 && <br />}
        </React.Fragment>
      );
    });
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsChatLoading(true);

    try {
      // Fetch all historical records
      const { data: records } = await supabase.from('medical_records').select('*');
      
      // Combine with the currently extracted (unsaved) data for context if available
      const allRecords = [...(records || [])];
      
      if (extractedData) {
        allRecords.push({
          title: extractedData.fileName || 'Current Uploaded Record',
          record_date: extractedData.documentDate || new Date().toISOString().split('T')[0],
          extracted_data: extractedData
        });
      }
      
      const answer = await chatWithRecords(userMsg, allRecords, 'English', true);
      setChatMessages(prev => [...prev, { role: 'assistant', content: answer }]);
    } catch (err) {
      console.error("Chat error:", err);
      let errorMessage = 'Sorry, I encountered an error connecting to the brain.';
      if (err.status === 429 || (err.message && err.message.includes('429')) || (err.message && err.message.includes('quota'))) {
        errorMessage = 'Sorry, the AI quota has been exceeded. Please try again later.';
      }
      setChatMessages(prev => [...prev, { role: 'assistant', content: errorMessage }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleFileSelect = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    
    setFile(selectedFile);
    setDocxHtml('');
    
    let textContext = null;

    if (selectedFile.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || selectedFile.name.endsWith('.docx')) {
      try {
        const arrayBuffer = await selectedFile.arrayBuffer();
        
        // Convert to HTML for client-side rich preview
        const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
        setDocxHtml(htmlResult.value);
        
        // Extract raw text for Gemini analysis
        const textResult = await mammoth.extractRawText({ arrayBuffer });
        textContext = textResult.value;
      } catch (err) {
        console.error("Error parsing Word document:", err);
      }
    }
    
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result);
      // Automatically start scanning once file is loaded
      startExtraction(reader.result.split(',')[1], selectedFile.type, selectedFile.name, selectedFile, textContext);
    };
    reader.readAsDataURL(selectedFile);
  };

  const startExtraction = async (base64String, mimeType, fileName, fileObject, textContext = null) => {
    setIsScanning(true);
    setExtractedData(null);
    setSaveSuccess(false);

    try {
      const { data: { user: activeUser } } = await supabase.auth.getUser();
      if (!activeUser) throw new Error("User not authenticated.");

      // 1. Upload raw file to Supabase Storage
      let path = null;
      let url = null;
      try {
        const { uploadFile } = await import('../../lib/supabaseClient');
        const uploadResult = await uploadFile(fileObject, activeUser.id);
        path = uploadResult.path;
        url = uploadResult.url;
      } catch (storageErr) {
        console.error("Storage upload failed:", storageErr);
        alert(
          "Storage Upload Failed!\n\n" +
          "Could not save file to Supabase storage. Please make sure a public storage bucket named 'medisync-files' has been created on your Supabase dashboard.\n\n" +
          "Details: " + (storageErr.message || storageErr)
        );
        setFile(null);
        setPreviewUrl(null);
        setIsScanning(false);
        return;
      }

      // 2. Extract with Gemini
      const data = await extractDocumentData(base64String, mimeType, textContext);
      
      // Attach metadata details
      data.fileName = fileName;
      data.filePath = path;
      data.fileUrl = url;
      
      setExtractedData(data);
    } catch (error) {
      console.error(error);
      alert("Failed to analyze the document. Please try again.");
      setFile(null);
      setPreviewUrl(null);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSaveToTimeline = async () => {
    if (!extractedData) return;
    setIsSaving(true);

    try {
      let recordDate = extractedData.documentDate;
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!recordDate || typeof recordDate !== 'string' || !dateRegex.test(recordDate)) {
        recordDate = new Date().toISOString().split('T')[0];
      }

      const { data: { user: activeUser }, error: userError } = await supabase.auth.getUser();

      if (userError || !activeUser) {
        alert("Please sign in to analyze documents.");
        window.location.reload();
        return;
      }

      // Check if user profile exists to satisfy foreign key constraint
      const { data: profileCheck, error: profileCheckError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', activeUser.id)
        .maybeSingle();

      if (profileCheckError) {
        console.error("Profile check error:", profileCheckError);
      }

      if (!profileCheck) {
        // Create default profile on the fly
        const { error: profileInsertError } = await supabase
          .from('profiles')
          .insert([{ 
            id: activeUser.id, 
            name: activeUser.email?.split('@')[0] || 'User',
            updated_at: new Date().toISOString()
          }]);
        
        if (profileInsertError) {
          console.error("Failed to create profile on-the-fly:", profileInsertError);
        }
      }

      const { error } = await supabase.from('medical_records').insert([
        {
          user_id: activeUser.id,
          title: extractedData.fileName || 'Uploaded Record',
          record_date: recordDate,
          extracted_data: extractedData
        }
      ]);

      if (!error) {
        setSaveSuccess(true);
        setTimeout(() => {
          // Reset to initial state after showing success
          setFile(null);
          setPreviewUrl(null);
          setExtractedData(null);
          setSaveSuccess(false);
        }, 3000);
      } else {
        console.error(error);
        alert("Error saving record to database.");
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while saving.");
    } finally {
      setIsSaving(false);
    }
  };

  const resetUpload = () => {
    setFile(null);
    setPreviewUrl(null);
    setDocxHtml('');
    setExtractedData(null);
    setSaveSuccess(false);
    setIsChatOpen(false);
    setChatMessages([{ role: 'assistant', content: 'Ask me anything about this report or compare it with past ones!' }]);
  };

  return (
    <div className="view-container ai-organizer-view">
      <div className="view-header">
        <h2><Activity className="icon-pulse" /> AI Record Organizer & Vault</h2>
        <p className="view-subtitle">Upload medical reports to extract values, or view and manage your secure medical storage vault.</p>
      </div>

      <div className="organizer-content">
        <div className="vault-tabs" style={{ display: 'flex', gap: '1rem', marginBottom: '2.5rem' }}>
          <button 
            className={`btn-${activeSubTab === 'scanner' ? 'primary' : 'secondary'}`} 
            style={{ flex: 1, margin: 0, padding: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            onClick={() => setActiveSubTab('scanner')}
          >
            <ScanLine size={18} /> Upload & Analyze
          </button>
          <button 
            className={`btn-${activeSubTab === 'vault' ? 'primary' : 'secondary'}`} 
            style={{ flex: 1, margin: 0, padding: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
            onClick={() => setActiveSubTab('vault')}
          >
            <FileText size={18} /> Medical Vault ({vaultRecords.length})
          </button>
        </div>

        {activeSubTab === 'vault' ? (
          <div>
            {loadingVault ? (
              <div className="loading-state">Loading medical vault...</div>
            ) : vaultRecords.length === 0 ? (
              <div className="empty-state" style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '16px', border: '1px dashed rgba(255,255,255,0.1)' }}>
                <FileText size={48} className="text-muted mb-4 mx-auto" style={{ opacity: 0.5 }} />
                <h3>Your Vault is Empty</h3>
                <p className="text-muted">Use the "Upload & Analyze" tab to scan and save medical files here.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1.5rem' }}>
                {vaultRecords.map(record => {
                  const dataCount = record.extracted_data?.data?.length || 0;
                  const docType = record.extracted_data?.documentType || 'Uncategorized';
                  const provider = record.extracted_data?.provider || 'Unknown Provider';
                  const summary = record.extracted_data?.summary || 'No summary available';
                  
                  return (
                    <div key={record.id} className="glass-panel p-6" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.06)', borderRadius: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '1.15rem', color: '#fff', fontWeight: 600 }}>{record.title}</h4>
                          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: '#a0aec0' }}>
                            <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{docType}</span> • {provider}
                          </p>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.85rem', color: '#a0aec0' }}>
                          <strong>Date:</strong> {record.record_date}
                        </div>
                      </div>

                      <div style={{ fontSize: '0.9rem', color: '#cbd5e1', background: 'rgba(255,255,255,0.015)', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.03)' }}>
                        <p style={{ margin: 0 }}><strong>AI Summary:</strong> {summary}</p>
                        <div style={{ marginTop: '0.4rem', fontSize: '0.78rem', color: '#94a3b8' }}>
                          <strong>Extracted parameters:</strong> {dataCount} mapped parameters
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.8rem' }}>
                        {record.extracted_data?.filePath ? (
                          <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 1rem', margin: 0 }} onClick={() => handleDownload(record)}>
                            <Download size={14}/> Download
                          </button>
                        ) : (
                          <span className="text-muted" style={{ fontSize: '0.8rem', alignSelf: 'center' }}>No source file</span>
                        )}
                        <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 1rem', margin: 0, borderColor: 'rgba(239, 68, 68, 0.4)', color: '#f87171' }} onClick={() => handleDeleteClick(record)}>
                          <Trash2 size={14}/> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            <div style={{ marginBottom: isChatOpen ? '2rem' : '3rem' }}>
              <BorderGlow className="full-width" fillOpacity={0}>
                <button 
                  className="btn-secondary" 
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 0 }}
                  onClick={() => setIsChatOpen(!isChatOpen)}
                >
                  {isChatOpen ? <><X size={18} /> Close Chat</> : <><MessageCircle size={18} /> Results ready when you are. Ask AI</>}
                </button>
              </BorderGlow>
            </div>

            {isChatOpen && (
              <div className="inline-ai-chat" style={{ marginBottom: '3rem' }}>
                <div className="inline-chat-header">
                  <h4>MediSync Brain (Organizer)</h4>
                  <p className="text-muted text-xs">Querying your entire medical history {extractedData ? '+ this report' : ''}</p>
                </div>
                <div className="inline-chat-messages">
                  {chatMessages.map((msg, i) => (
                    <div key={i} className={`message ${msg.role}`}>
                      {formatMessage(msg.content)}
                    </div>
                  ))}
                  {isChatLoading && <div className="message assistant typing">Thinking...</div>}
                  <div ref={chatMessagesEndRef} />
                </div>
                <form className="inline-chat-input" onSubmit={handleSendChat}>
                  <input 
                    type="text" 
                    placeholder="e.g. Compare my last 3 reports..." 
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    disabled={isChatLoading}
                  />
                  <button type="submit" disabled={isChatLoading || !chatInput.trim()}>
                    <Send size={16}/>
                  </button>
                </form>
              </div>
            )}

            {!file && !extractedData && !isScanning && (
              <div 
                className="upload-dropzone" 
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="dropzone-inner">
                  <UploadCloud size={48} className="text-primary mb-4" />
                  <h3>Drag & Drop or Click to Upload</h3>
                  <p>Supports PDF, Word Documents, Lab Reports, Prescriptions</p>
                  <ClickSpark className="mt-6 mx-auto">
                    <BorderGlow>
                      <button className="btn-primary" style={{ margin: 0 }}>Select File</button>
                    </BorderGlow>
                  </ClickSpark>
                </div>
                <input 
                  type="file" 
                  accept="image/*,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" 
                  ref={fileInputRef}
                  onChange={handleFileSelect} 
                  style={{ display: 'none' }} 
                />
              </div>
            )}

            {(isScanning || file) && !extractedData && (
              <div className="scanning-container">
                <div className="document-preview-wrapper">
                  <div className="scan-line"></div>
                  {file.type.startsWith('image/') ? (
                    <img src={previewUrl} alt="Document preview" className="document-preview-img" />
                  ) : file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' && docxHtml ? (
                    <div className="docx-preview-container" style={{ background: 'rgba(0, 0, 0, 0.25)', padding: '1.5rem', borderRadius: '12px', color: '#cbd5e1', maxHeight: '350px', overflowY: 'auto', textAlign: 'left', border: '1px solid rgba(255,255,255,0.08)', width: '100%' }}>
                      <div dangerouslySetInnerHTML={{ __html: docxHtml }} />
                    </div>
                  ) : (
                    <div className="pdf-preview-placeholder">
                      <FileText size={64} />
                      <p>{file.name}</p>
                    </div>
                  )}
                </div>
                <div className="scanning-status">
                  <ScanLine className="animate-spin text-primary" size={24} />
                  <h3>AI is analyzing your document...</h3>
                  <p>Extracting values like Cholesterol, HDL, Sugar, and mapping reference ranges.</p>
                </div>
              </div>
            )}

            {extractedData && (
              <div className="extracted-results-container">
                <div className="results-header">
                  <div className="success-badge">
                    <CheckCircle size={18} /> Analysis Complete
                  </div>
                  <button className="btn-secondary" onClick={resetUpload}>Analyze Another File</button>
                </div>

                <div className="structured-data-card">
                  <div className="card-header">
                    <div>
                      <h3>{extractedData.documentType || 'Medical Report'}</h3>
                      <p className="text-muted">{extractedData.documentDate || 'Date Not Found'}</p>
                    </div>
                    {extractedData.provider && (
                      <div className="provider-tag">{extractedData.provider}</div>
                    )}
                  </div>

                  {extractedData.summary && (
                    <div className="ai-summary">
                      <p><strong>AI Summary:</strong> {extractedData.summary}</p>
                    </div>
                  )}

                  <div className="data-table">
                    <div className="table-header">
                      <span>Parameter</span>
                      <span>Value</span>
                      <span>Reference Range</span>
                    </div>
                    
                    {extractedData.data && extractedData.data.map((item, idx) => (
                      <div key={idx} className={`table-row ${item.isAbnormal ? 'abnormal-row' : ''}`}>
                        <span className="param-name">
                          {item.testName || item.medication}
                        </span>
                        <span className="param-value">
                          {item.value || item.dosage} {item.unit || item.frequency}
                          {item.isAbnormal && <AlertCircle size={14} className="alert-icon text-red" />}
                        </span>
                        <span className="param-range text-muted">
                          {item.referenceRange || '-'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="results-actions">
                    <ClickSpark className="full-width">
                      <BorderGlow className="full-width">
                        <button 
                          className={`btn-primary full-width flex-center ${saveSuccess ? 'success-btn' : ''}`} 
                          onClick={handleSaveToTimeline}
                          disabled={isSaving || saveSuccess}
                        >
                          {isSaving ? 'Saving...' : 
                           saveSuccess ? <><CheckCircle size={18} /> Saved to Timeline!</> : 
                           <><Save size={18} /> Save to Timeline</>}
                        </button>
                      </BorderGlow>
                    </ClickSpark>
                    <p className="helper-text mt-4 text-center">Instead of storing PDFs, MediSync stores these structured values.</p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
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
