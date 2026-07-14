import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { Pill, Sun, Sunrise, Moon, Bell, BellRing, Clock, Download, Trash2, User, RefreshCw } from 'lucide-react';
import UploadButton from '../UploadButton';
import ClickSpark from '../ClickSpark';
import BorderGlow from '../BorderGlow';
import NeumorphicConfirmModal from '../NeumorphicConfirmModal';

export default function PrescriptionsView({ session }) {
  const [prescriptions, setPrescriptions] = useState([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const fetchPrescriptions = async () => {
    const { data, error } = await supabase
      .from('medical_records')
      .select('*')
      .eq('document_type', 'Prescription')
      .order('record_date', { ascending: false });
      
    if (!error && data) {
      setPrescriptions(data);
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
      fetchPrescriptions();
      alert("Prescription permanently deleted.");
    } catch (err) {
      console.error("Deletion failed:", err);
      alert("Failed to delete prescription: " + err.message);
    }
  };

  // Group all extracted medications by time of day
  const getDailySchedule = () => {
    const schedule = {
      morning: [],
      afternoon: [],
      night: []
    };

    prescriptions.forEach(record => {
      if (record.extracted_data && record.extracted_data.data) {
        record.extracted_data.data.forEach(med => {
          // ensure it's a medication object (from prescriptions)
          if (med.medication) {
            const medData = {
              name: med.medication,
              dosage: med.dosage,
              food: med.foodInstructions,
              duration: med.duration,
              recordTitle: record.title
            };
            
            if (med.morning) schedule.morning.push(medData);
            if (med.afternoon) schedule.afternoon.push(medData);
            if (med.night) schedule.night.push(medData);
          }
        });
      }
    });

    return schedule;
  };

  const schedule = getDailySchedule();

  const renderMedicationCard = (med, idx) => (
    <div key={idx} className="medication-card interactive-card">
      <div className="med-header">
        <h4><Pill size={16} /> {med.name}</h4>
        <span className="med-dose">{med.dosage}</span>
      </div>
      <div className="med-details">
        {med.food && <span className="med-tag food-tag">{med.food}</span>}
        {med.duration && <span className="med-tag duration-tag"><Clock size={12}/> {med.duration}</span>}
      </div>
      <div className="med-source">From: {med.recordTitle}</div>
    </div>
  );

  return (
    <div className="dashboard-view prescriptions-view">
      <div className="view-header" style={{ marginBottom: '1rem' }}>
        <h2>Prescription Scanner & Pill Reminder</h2>
        <div className="flex-center gap-2">
          <ClickSpark>
            <BorderGlow>
              <button 
                className={`btn-${notificationsEnabled ? 'secondary' : 'primary'}`} 
                onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                style={{ margin: 0, padding: '0.6rem 1rem' }}
              >
                {notificationsEnabled ? <><BellRing size={18}/> Reminders On</> : <><Bell size={18}/> Enable Reminders</>}
              </button>
            </BorderGlow>
          </ClickSpark>
          <UploadButton session={session} onUploadComplete={fetchPrescriptions} />
        </div>
      </div>
      
      <p className="text-muted" style={{ marginBottom: '2rem' }}>
        Upload a prescription, and our AI will automatically extract the medications and build your daily schedule.
      </p>

      {prescriptions.length === 0 ? (
        <div className="empty-state">
          <Pill size={48} className="text-muted mb-4 mx-auto" />
          <p>No prescriptions found. Upload a prescription image to get started.</p>
        </div>
      ) : (
        <>
          <div className="schedule-container">
            
            <div className="schedule-column morning-col">
              <div className="col-header">
                <Sunrise size={24} className="time-icon text-yellow" />
                <h3>Morning</h3>
              </div>
              <div className="col-content">
                {schedule.morning.length === 0 ? (
                  <p className="empty-time">No pills scheduled.</p>
                ) : (
                  schedule.morning.map((med, idx) => renderMedicationCard(med, idx))
                )}
              </div>
            </div>

            <div className="schedule-column afternoon-col">
              <div className="col-header">
                <Sun size={24} className="time-icon text-orange" />
                <h3>Afternoon</h3>
              </div>
              <div className="col-content">
                {schedule.afternoon.length === 0 ? (
                  <p className="empty-time">No pills scheduled.</p>
                ) : (
                  schedule.afternoon.map((med, idx) => renderMedicationCard(med, idx))
                )}
              </div>
            </div>

            <div className="schedule-column night-col">
              <div className="col-header">
                <Moon size={24} className="time-icon text-blue" />
                <h3>Night</h3>
              </div>
              <div className="col-content">
                {schedule.night.length === 0 ? (
                  <p className="empty-time">No pills scheduled.</p>
                ) : (
                  schedule.night.map((med, idx) => renderMedicationCard(med, idx))
                )}
              </div>
            </div>

          </div>

          <div className="prescriptions-details-section" style={{ marginTop: '4rem', paddingBottom: '4rem' }}>
            <h3 style={{ fontSize: '1.4rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--color-card-border)', paddingBottom: '0.5rem', color: 'var(--color-text)' }}>Your Prescriptions</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
              {prescriptions.map(record => {
                const fileData = record.extracted_data;
                const meds = fileData?.data || [];
                const doctor = meds[0]?.doctorDetails || fileData?.provider || 'Unknown Doctor';
                const refill = meds[0]?.refillInfo || 'No refill info';
                
                return (
                  <div key={record.id} className="glass-panel p-6" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '260px', background: 'var(--color-card-bg)', border: '1px solid #a3b8cc', borderRadius: '16px', boxShadow: 'var(--color-card-shadow)' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                        <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--color-text)', fontWeight: 600 }}>{record.title}</h4>
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>{record.record_date}</span>
                      </div>
                      
                      <div style={{ marginBottom: '1.2rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                          <User size={14} style={{ color: 'var(--color-text)' }} /> 
                          <span style={{ color: 'var(--color-text)', opacity: 0.8, fontWeight: 500 }}>Doctor:</span> {doctor}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <RefreshCw size={14} style={{ color: 'var(--color-text)' }} /> 
                          <span style={{ color: 'var(--color-text)', opacity: 0.8, fontWeight: 500 }}>Refill Info:</span> {refill}
                        </div>
                      </div>

                      <div style={{ background: 'rgba(0, 0, 0, 0.02)', padding: '0.8rem 1rem', borderRadius: '12px', marginBottom: '1rem', border: '1px solid var(--color-card-border)' }}>
                        <h5 style={{ margin: '0 0 0.5rem 0', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--color-text-muted)', fontWeight: 600, letterSpacing: '0.5px' }}>Medications</h5>
                        <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.85rem', color: 'var(--color-text)' }}>
                          {meds.map((m, idx) => (
                            <li key={idx} style={{ marginBottom: '0.4rem' }}>
                              <strong style={{ color: 'var(--color-text)' }}>{m.medication}</strong> - {m.dosage} ({m.duration || 'unspecified'})
                              {m.foodInstructions && <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.1rem' }}>{m.foodInstructions}</div>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.8rem', borderTop: '1px solid var(--color-card-border)', paddingTop: '1rem', marginTop: 'auto' }}>
                      {record.extracted_data?.filePath ? (
                        <button className="btn-secondary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', padding: '0.5rem', margin: 0 }} onClick={() => handleDownload(record)}>
                          <Download size={14}/> Download
                        </button>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.8rem', alignSelf: 'center', flex: 1, textAlign: 'center' }}>No source file</span>
                      )}
                      <button className="btn-secondary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', padding: '0.5rem', margin: 0, borderColor: 'rgba(239, 68, 68, 0.4)', color: '#ef4444' }} onClick={() => handleDeleteClick(record)}>
                        <Trash2 size={14}/> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
      <NeumorphicConfirmModal 
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Confirm Deletion"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}"? This will delete the medication schedule, prescription details, and the file from storage.`}
      />
    </div>
  );
}
