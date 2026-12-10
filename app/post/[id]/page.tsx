'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { createNotification } from '@/lib/notifications';
import { applyLike } from '@/lib/posts/like-state.mjs';
import { toast } from 'sonner';
import Link from 'next/link';
import { ArrowLeft, ThumbsUp, MessageCircle, Share2, Bookmark, Clock, User } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { id } from 'date-fns/locale';

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const [post, setPost] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const postId = params.id as string;

  useEffect(() => {
    fetchPost();
    checkAuth();
  }, [postId]);

  useEffect(() => {
    if (post && user) {
      const liked = post.likes?.some((l: any) => l.user_id === user.id);
      setIsLiked(!!liked);
    }
  }, [post, user]);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setUser(user);
    if (!user) return;

    const { data: saved } = await supabase
      .from('bookmarks')
      .select('id')
      .eq('user_id', user.id)
      .eq('post_id', postId)
      .maybeSingle();

    if (saved) setIsSaved(true);
  };

  const fetchPost = async () => {
    try {
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles(username, avatar_url, full_name),
          likes(id, user_id),
          comments(id, content, created_at, user_id, profiles(username, avatar_url))
        `)
        .eq('id', postId)
        .single();

      if (error) throw error;
      setPost(data);

      // Cek apakah user sudah like
      if (user) {
        const liked = data.likes?.some((l: any) => l.user_id === user.id);
        setIsLiked(!!liked);
      }

    } catch (error) {
      console.error('Error fetching post:', error);
      toast.error('Postingan tidak ditemukan');
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async () => {
    if (!user) {
      toast.error('Login dulu untuk like');
      return;
    }

    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    setPost((prev: any) => prev ? applyLike(prev, user.id, nextLiked) : prev);

    try {
      if (nextLiked) {
        const { error } = await supabase
          .from('likes')
          .insert({ post_id: postId, user_id: user.id });
        if (error) throw error;
        void createNotification({ supabase, userId: post?.user_id, actorId: user.id, type: 'like', postId, message: 'menyukai postingan Anda' });
        toast.success('Berhasil like! ❤️');
      } else {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        if (error) throw error;
        toast.success('Like dihapus');
      }
    } catch (error) {
      setIsLiked(!nextLiked);
      setPost((prev: any) => prev ? applyLike(prev, user.id, !nextLiked) : prev);
      toast.error('Gagal memproses like');
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.error('Login dulu untuk menyimpan');
      return;
    }

    const nextSaved = !isSaved;
    setIsSaved(nextSaved);

    try {
      if (nextSaved) {
        const { error } = await supabase
          .from('bookmarks')
          .insert({ 
            post_id: postId, 
            user_id: user.id,
            bookmark_type: 'post'
          });
        if (error) throw error;
        toast.success('Disimpan ke koleksi! 📌');
      } else {
        const { error } = await supabase
          .from('bookmarks')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        if (error) throw error;
        toast.success('Dihapus dari koleksi');
      }
    } catch (error) {
      setIsSaved(!nextSaved);
      toast.error('Gagal menyimpan');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500/20 border-t-purple-500" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Postingan tidak ditemukan</h1>
          <Link href="/explore" className="text-purple-400 hover:text-purple-300">
            Kembali ke Explore
          </Link>
        </div>
      </div>
    );
  }

  const timeAgo = formatDistanceToNow(new Date(post.created_at), {
    addSuffix: true,
    locale: id
  });

  return (
    <div className="min-h-screen bg-[#0a0a0f] py-20 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Back button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Kembali</span>
        </button>

        {/* Post card */}
        <div className="bg-[#1a1a2e] border border-white/10 rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="p-6 border-b border-white/10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-xl font-bold text-white">
                {post.profiles?.avatar_url ? (
                  <img src={post.profiles.avatar_url} alt={post.profiles.username} className="w-full h-full rounded-xl object-cover" />
                ) : (
                  post.profiles?.username?.charAt(0).toUpperCase() || 'U'
                )}
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">{post.profiles?.username || 'Anonymous'}</h2>
                <p className="text-sm text-gray-400 flex items-center gap-1">
                  <Clock size={14} />
                  {timeAgo}
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {post.title && (
              <h1 className="text-2xl font-bold text-white mb-4">{post.title}</h1>
            )}
            <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
              {post.content}
            </p>
          </div>

          {/* Image (if any) */}
          {post.image_url && (
            <div className="border-y border-white/10">
              <img
                src={post.image_url}
                alt={post.title || 'Post image'}
                className="w-full max-h-[500px] object-contain bg-black/50"
              />
            </div>
          )}

          {/* Actions */}
          <div className="p-6 border-t border-white/10">
            <div className="flex items-center gap-4">
              <button
                onClick={handleLike}
                className={`post-like-btn flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                  isLiked ? 'post-like-active text-pink-500 bg-pink-500/10' : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <ThumbsUp size={20} fill={isLiked ? 'currentColor' : 'none'} strokeWidth={isLiked ? 0 : 1.8} />
                <span>{post.likes?.length || 0}</span>
              </button>

              <button
                onClick={handleSave}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                  isSaved ? 'text-yellow-500 bg-yellow-500/10' : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Bookmark size={20} fill={isSaved ? 'currentColor' : 'none'} />
                <span>Simpan</span>
              </button>

              <button
                onClick={() => {
                  navigator.clipboard.writeText(window.location.href);
                  toast.success('Link copied! 📋');
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
              >
                <Share2 size={20} />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes postLikePop{0%{transform:scale(1)}45%{transform:scale(1.16)}100%{transform:scale(1)}}
        .post-like-active svg{animation:postLikePop .3s ease both}
        @media(prefers-reduced-motion:reduce){.post-like-active svg{animation:none !important}}
      `}</style>
    </div>
  );
}