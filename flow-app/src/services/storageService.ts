import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

// ============================================
// FILE ATTACHMENTS (Firebase Storage)
// ============================================

export interface Attachment {
    id: string;
    name: string;
    url: string;
    type: string; // mime type
    size: number; // bytes
    uploadedAt: number;
    uploadedBy: string;
}

/**
 * Upload a file to Firebase Storage under task attachments.
 * Returns the Attachment metadata object ready to be stored in Firestore.
 */
export async function uploadTaskAttachment(
    taskId: string,
    file: File,
    userId: string,
): Promise<Attachment> {
    const fileId = crypto.randomUUID();
    const ext = file.name.split(".").pop() || "bin";
    const storagePath = `tasks/${taskId}/attachments/${fileId}.${ext}`;

    const storageRef = ref(storage, storagePath);

    // Upload the file
    await uploadBytes(storageRef, file, {
        contentType: file.type,
        customMetadata: {
            originalName: file.name,
            uploadedBy: userId,
        },
    });

    // Get the download URL
    const url = await getDownloadURL(storageRef);

    return {
        id: fileId,
        name: file.name,
        url,
        type: file.type,
        size: file.size,
        uploadedAt: Date.now(),
        uploadedBy: userId,
    };
}

/**
 * Upload a file for a comment attachment.
 * Same storage logic, different path prefix for clarity.
 */
export async function uploadCommentAttachment(
    taskId: string,
    file: File,
    userId: string,
): Promise<Attachment> {
    const fileId = crypto.randomUUID();
    const ext = file.name.split(".").pop() || "bin";
    const storagePath = `tasks/${taskId}/comments/${fileId}.${ext}`;

    const storageRef = ref(storage, storagePath);

    await uploadBytes(storageRef, file, {
        contentType: file.type,
        customMetadata: {
            originalName: file.name,
            uploadedBy: userId,
        },
    });

    const url = await getDownloadURL(storageRef);

    return {
        id: fileId,
        name: file.name,
        url,
        type: file.type,
        size: file.size,
        uploadedAt: Date.now(),
        uploadedBy: userId,
    };
}

/**
 * Helper: checks if a MIME type represents an image
 */
export function isImageType(mimeType: string): boolean {
    return mimeType.startsWith("image/");
}

/**
 * Helper: format file size for display
 */
export function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Maximum file size allowed (10 MB)
 */
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Accepted file types for the file picker
 */
export const ACCEPTED_FILE_TYPES = "image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip";
