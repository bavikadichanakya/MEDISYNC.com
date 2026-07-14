import React, { useRef, useState } from 'react';
import { UploadCloud, Activity } from 'lucide-react';
import { supabase, uploadFile } from '../lib/supabaseClient';
import { extractDocumentData } from '../lib/aiService';
import BorderGlow from './BorderGlow';
import ClickSpark from './ClickSpark';
import mammoth from 'mammoth';

export default function UploadButton({ session, onUploadComplete }) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setIsUploading(true);
    
    try {
      // 1. Get active user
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
 
      // 2. Upload raw file to Supabase Storage
      let path = null;
      let url = null;
      try {
        const uploadResult = await uploadFile(file, activeUser.id);
        path = uploadResult.path;
        url = uploadResult.url;
      } catch (storageErr) {
        console.error("Supabase Storage upload failed:", storageErr);
        alert(
          "Storage Upload Failed!\n\n" +
          "Could not save file to Supabase storage. Please make sure a public storage bucket named 'medisync-files' has been created on your Supabase dashboard.\n\n" +
          "Details: " + (storageErr.message || storageErr)
        );
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
 
      // 3. Read file as base64 for Gemini processing, and extract raw text if .docx
      let textContext = null;
      if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.name.endsWith('.docx')) {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const mammothResult = await mammoth.extractRawText({ arrayBuffer });
          textContext = mammothResult.value;
        } catch (err) {
          console.error("Error extracting text from docx:", err);
        }
      }

      const base64String = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (reader.result) {
            resolve(reader.result.split(',')[1]);
          } else {
            reject(new Error("Failed to read file"));
          }
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
        
      // 4. Extract data with Gemini
      const extractedData = await extractDocumentData(base64String, file.type, textContext);
      
      // Validate date format (YYYY-MM-DD)
      let recordDate = extractedData.documentDate;
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!recordDate || typeof recordDate !== 'string' || !dateRegex.test(recordDate)) {
        recordDate = new Date().toISOString().split('T')[0];
      }
 
      // Save file details in extracted_data
      const finalExtractedData = {
        ...extractedData,
        filePath: path,
        fileUrl: url
      };
      
      // 5. Save record to database
      const { error } = await supabase.from('medical_records').insert([
        {
          user_id: activeUser.id,
          title: file.name,
          record_date: recordDate,
          extracted_data: finalExtractedData
        }
      ]);
      
      if (!error) {
        alert("Success! Your medical record has been analyzed and saved.");
        if (onUploadComplete) onUploadComplete();
      } else {
        console.error("Supabase Error:", error);
        alert(`Error saving record to database: ${error.message}`);
      }
    } catch (err) {
      console.error("Upload Error:", err);
      alert("Failed to process file. Please check the console for details.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };
 
  return (
    <div>
      <input 
        type="file" 
        accept="image/*,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" 
        ref={fileInputRef}
        onChange={handleFileUpload} 
        style={{ display: 'none' }} 
      />

      <ClickSpark>
        <BorderGlow>
          <button 
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
          >
            {isUploading ? (
              <><Activity className="animate-spin" size={18} /> Processing AI...</>
            ) : (
              <><UploadCloud size={18} /> Upload Record</>
            )}
          </button>
        </BorderGlow>
      </ClickSpark>
    </div>
  );
}
