'use client';

import { useState, useRef } from 'react';
import { createClient } from '../lib/supabase-client';
import type { StepUpload } from '../lib/types';

interface Props {
  projectId: string;
  stepKey: string;
  uploads: StepUpload[];
  onChange: (uploads: StepUpload[]) => void;
}

const BUCKET = 'project-files';

export default function UploadPanel({ projectId, stepKey, uploads, onChange }: Props) {
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const ext = file.name.split('.').pop();
    const storagePath = `${projectId}/${stepKey}/${Date.now()}_${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, file);

    if (uploadError) {
      alert('업로드 실패: ' + uploadError.message);
      setUploading(false);
      return;
    }

    const { data: meta, error: metaError } = await supabase
      .from('step_uploads')
      .insert({
        project_id: projectId,
        step_key: stepKey,
        file_name: file.name,
        storage_path: storagePath,
        file_size: file.size,
        mime_type: file.type,
      })
      .select()
      .single();

    if (metaError) {
      alert('메타데이터 저장 실패: ' + metaError.message);
      await supabase.storage.from(BUCKET).remove([storagePath]);
    } else if (meta) {
      onChange([...uploads, meta as StepUpload]);
    }

    setUploading(false);
    if (fileInput.current) fileInput.current.value = '';
  };

  const handleDownload = async (upload: StepUpload) => {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(upload.storage_path, 60);

    if (error) {
      alert('다운로드 URL 생성 실패: ' + error.message);
      return;
    }
    if (data) window.open(data.signedUrl, '_blank');
  };

  const handleDelete = async (upload: StepUpload) => {
    if (!confirm(`"${upload.file_name}"을 삭제하시겠습니까?`)) return;

    await supabase.storage.from(BUCKET).remove([upload.storage_path]);
    const { error } = await supabase.from('step_uploads').delete().eq('id', upload.id);

    if (!error) {
      onChange(uploads.filter(u => u.id !== upload.id));
    } else {
      alert('삭제 실패: ' + error.message);
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5 items-center w-full md:w-auto">
      {uploads.map(u => (
        <div
          key={u.id}
          className="flex items-center gap-1 px-2 py-1 bg-sky-50 text-sky-800 text-[11px] rounded border border-sky-100"
        >
          <button
            onClick={() => handleDownload(u)}
            className="hover:underline truncate max-w-32"
            title={u.file_name}
          >
            📎 {u.file_name}
          </button>
          <button
            onClick={() => handleDelete(u)}
            className="ml-1 text-sky-400 hover:text-red-500"
            title="삭제"
          >
            ×
          </button>
        </div>
      ))}
      <label className="px-2 py-1 text-[11px] text-stone-600 bg-stone-50 border border-stone-200 rounded cursor-pointer hover:bg-stone-100">
        {uploading ? '업로드중...' : '+ 파일'}
        <input
          ref={fileInput}
          type="file"
          onChange={handleUpload}
          disabled={uploading}
          className="hidden"
        />
      </label>
    </div>
  );
}
