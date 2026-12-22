import * as ImagePicker from 'expo-image-picker';
import { MAX_MB } from './config.js';

/** Pick a photo/video from the gallery (or take one with the camera).
 *  kind: 'all' | 'image' | 'video'. Returns { uri, name, type, isVideo } or null. */
export async function pickMedia({ kind = 'all', camera = false } = {}) {
  const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const mediaTypes = kind === 'image' ? ImagePicker.MediaTypeOptions.Images : kind === 'video' ? ImagePicker.MediaTypeOptions.Videos : ImagePicker.MediaTypeOptions.All;
  const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const res = await fn({ mediaTypes, quality: 0.85, videoMaxDuration: 120 });
  if (res.canceled || !res.assets || !res.assets[0]) return null;
  const a = res.assets[0];
  const isVideo = a.type === 'video';
  const ext = (a.uri.split('.').pop() || (isVideo ? 'mp4' : 'jpg')).split('?')[0].toLowerCase();
  return {
    uri: a.uri,
    name: a.fileName || (isVideo ? 'video.' : 'photo.') + ext,
    type: a.mimeType || (isVideo ? 'video/mp4' : 'image/jpeg'),
    isVideo,
    size: a.fileSize || 0,
  };
}

/** upload a picked file; returns { url, kind } or throws */
export async function uploadFile(api, file, t) {
  if (file.size && file.size > MAX_MB * 1024 * 1024) { const e = new Error('big'); e.code = 'file_too_large'; throw e; }
  return api.upload({ uri: file.uri, name: file.name, type: file.type });
}
