import { createClient } from '@supabase/supabase-js';

// Use environment variables exclusively
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Initiates the Google OAuth sign-in flow.
 * @returns {Promise<any>} Response data from Supabase Auth.
 */
export const signInWithGoogle = async () => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  return data;
};

/**
 * Uploads a file to the 'medisync-files' storage bucket.
 * @param {File} file - The file object to upload.
 * @param {string} userId - Optional user ID to structure files in user-specific paths.
 * @returns {Promise<{ path: string, url: string }>} Path and public URL of the uploaded file.
 */
export const uploadFile = async (file, userId) => {
  if (!file) throw new Error('No file provided for upload.');

  const fileExt = file.name.split('.').pop();
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
  const filePath = userId ? `${userId}/${fileName}` : fileName;

  const { error } = await supabase.storage
    .from('medisync-files')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage
    .from('medisync-files')
    .getPublicUrl(filePath);

  return {
    path: filePath,
    url: publicUrl,
  };
};

/**
 * Downloads a file from the 'medisync-files' storage bucket.
 * @param {string} filePath - The path of the file in the bucket.
 * @returns {Promise<Blob>} The downloaded file content as a Blob.
 */
export const downloadFile = async (filePath) => {
  if (!filePath) throw new Error('No file path provided for download.');

  const { data, error } = await supabase.storage
    .from('medisync-files')
    .download(filePath);

  if (error) throw error;
  return data;
};

