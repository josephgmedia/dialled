import { createClient } from '@supabase/supabase-js';
import { validateLibrary } from './library.js';

export async function createCloud(onSession) {
  const response = await fetch('/api/config', { cache:'no-store' });
  if (!response.ok) return null;
  const config = await response.json();
  if (!config.configured) return null;
  const client = createClient(config.url, config.publishableKey, {
    auth:{ flowType:'pkce', detectSessionInUrl:true, persistSession:true, autoRefreshToken:true }
  });
  client.auth.onAuthStateChange((_event, session) => {
    // Keep Supabase calls outside the auth callback's internal lock.
    setTimeout(() => onSession(session), 0);
  });
  const photoCache = new Map();
  async function hydrate(data) {
    const library = validateLibrary(data);
    const photos = library.coffees.filter(coffee => coffee.photoPath);
    if (photos.length) {
      const { data:links, error } = await client.storage.from('bag-photos')
        .createSignedUrls(photos.map(coffee => coffee.photoPath), 3600);
      if (error) throw error;
      for (const coffee of photos) {
        const link = links.find(item => item.path === coffee.photoPath);
        if (link?.signedUrl) coffee.photo = link.signedUrl;
        else delete coffee.photo;
      }
    }
    return library;
  }
  return {
    async signIn() {
      const { error } = await client.auth.signInWithOAuth({
        provider:'google', options:{ redirectTo:window.location.origin+'/' }
      });
      if (error) throw error;
    },
    async signOut() {
      const { error } = await client.auth.signOut({ scope:'local' });
      if (error) throw error;
    },
    async load() {
      const { data:{user}, error:authError } = await client.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Please sign in again.');
      const { data, error } = await client.from('dialled_libraries')
        .select('data,revision').eq('owner_id',user.id).maybeSingle();
      if (error) throw error;
      return data ? { data:await hydrate(data.data), revision:Number(data.revision) } : null;
    },
    async save(data, revision, ownerId) {
      const library = structuredClone(data);
      const resolvedPhotos = [];
      for (const coffee of library.coffees) {
        if (coffee.photo?.startsWith('data:image/')) {
          const original = coffee.photo;
          const blob = await (await fetch(original)).blob();
          if (blob.size > 2*1024*1024) throw new Error('A bag photo is too large. Choose a smaller image.');
          const digest = await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
          const hash = [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
          const extension = blob.type==='image/png'?'png':blob.type==='image/jpeg'?'jpg':'webp';
          const photoPath = ownerId+'/'+hash+'.'+extension;
          if (!photoCache.has(photoPath)) {
            const { error } = await client.storage.from('bag-photos').upload(photoPath,blob,{
              contentType:blob.type, upsert:false, cacheControl:'3600'
            });
            if (error && String(error.statusCode)!=='409') throw error;
            photoCache.set(photoPath,true);
          }
          coffee.photoPath = photoPath;
          resolvedPhotos.push({ id:coffee.id, original, photoPath });
        }
        // Signed URLs expire and are never part of the canonical cloud record.
        if (coffee.photoPath) delete coffee.photo;
      }
      library.schemaVersion = 1;
      const { data:result, error } = await client.rpc('save_dialled_library', {
        library_owner:ownerId, expected_revision:revision, library_data:library
      });
      if (error) {
        if (error.code==='40001') throw Object.assign(new Error('Another device saved a newer version.'),{conflict:true});
        throw error;
      }
      return { revision:Number(result), resolvedPhotos };
    },
    hydrate,
    destroy(){client.auth.stopAutoRefresh();}
  };
}
