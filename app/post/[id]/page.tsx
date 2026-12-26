'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { createNotification } from '@/lib/notifications';
import { applyLike } from '@/lib/posts/like-state.mjs';
import { toast } from 'sonner';
import Link from 'next/link';
import { ArrowLeft, ThumbsUp, MessageCircle, Share2, Bookmark, Clock, Trash2, Send } from 'lucide-react';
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
  const [likePulse, setLikePulse] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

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
    setLikePulse((c) => c + 1);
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

  const handleSendComment = async () => {
    if (!user || sendingComment) return;
    const content = newComment.trim();
    if (!content) return;

    setSendingComment(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert({ post_id: postId, user_id: user.id, content })
        .select('id, content, created_at, user_id, profiles(username, avatar_url)')
        .single();

      if (error) throw error;

      setPost((prev: any) =>
        prev ? { ...prev, comments: [...(prev.comments || []), data] } : prev
      );
      setNewComment('');

      if (post?.user_id && post.user_id !== user.id) {
        void createNotification({
          supabase,
          userId: post.user_id,
          actorId: user.id,
          type: 'comment',
          postId,
          commentId: data.id,
          message: 'berkomentar pada postingan Anda',
        });
      }
    } catch (error) {
      console.error('Error sending comment:', error);
      toast.error('Gagal mengirim komentar');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user || deletingCommentId) return;

    setDeletingCommentId(commentId);
    try {
      const { error } = await supabase
        .from('comments')
        .delete()
        .eq('id', commentId)
        .eq('user_id', user.id);

      if (error) throw error;

      setPost((prev: any) =>
        prev
          ? { ...prev, comments: (prev.comments || []).filter((c: any) => c.id !== commentId) }
          : prev
      );
      toast.success('Komentar dihapus');
    } catch (error) {
      console.error('Error deleting comment:', error);
      toast.error('Gagal menghapus komentar');
    } finally {
      setDeletingCommentId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500/20 border-t-purple-500" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[var(--text)] mb-4">Postingan tidak ditemukan</h1>
          <Link href="/explore" className="text-[var(--accent)] hover:opacity-80">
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

  const comments = [...(post.comments || [])].sort(
    (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  const commentCount = comments.length;

  return (
    <div className="min-h-screen bg-[var(--bg)] py-20 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Back button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-[var(--text-2)] hover:text-[var(--text)] mb-6 transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Kembali</span>
        </button>

        {/* Post card */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl overflow-hidden">
          {/* Header */}
          <div className="p-6 border-b border-[var(--border)]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-xl font-bold text-white overflow-hidden">
                {post.profiles?.avatar_url ? (
                  <img src={post.profiles.avatar_url} alt={post.profiles.username} className="w-full h-full rounded-xl object-cover" />
                ) : (
                  post.profiles?.username?.charAt(0).toUpperCase() || 'U'
                )}
              </div>
              <div>
                <h2 className="text-lg font-bold text-[var(--text)]">{post.profiles?.username || 'Anonymous'}</h2>
                <p className="text-sm text-[var(--text-muted)] flex items-center gap-1">
                  <Clock size={14} />
                  {timeAgo}
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {post.title && (
              <h1 className="text-2xl font-bold text-[var(--text)] mb-4">{post.title}</h1>
            )}
            <p className="text-[var(--text-2)] leading-relaxed whitespace-pre-wrap">
              {post.content}
            </p>
          </div>

          {/* Image (if any) */}
          {post.image_url && (
            <div className="border-y border-[var(--border)]">
              <img
                src={post.image_url}
                alt={post.title || 'Post image'}
                className="w-full max-h-[500px] object-contain bg-[var(--bg-elevated)]"
              />
            </div>
          )}

          {/* Actions */}
          <div className="p-6 border-t border-[var(--border)]">
            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={handleLike}
                aria-label="Suka"
                className={`post-like-btn flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                  isLiked
                    ? 'text-pink-500 bg-pink-500/10'
                    : 'text-[var(--text-2)] hover:text-pink-500 hover:bg-pink-500/10'
                } ${isLiked && likePulse > 0 ? 'post-like-active' : ''}`}
              >
                <ThumbsUp key={likePulse} size={20} fill={isLiked ? 'currentColor' : 'none'} strokeWidth={isLiked ? 0 : 1.8} />
                <span>{post.likes?.length || 0}</span>
              </button>

              <button
                onClick={() => setShowComments((v) => !v)}
                aria-expanded={showComments}
                aria-label="Komentar"
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                  showComments
                    ? 'text-[var(--accent)] bg-[var(--accent-dim)]'
                    : 'text-[var(--text-2)] hover:text-[var(--accent)] hover:bg-[var(--accent-dim)]'
                }`}
              >
                <MessageCircle size={20} />
                <span>{commentCount}</span>
              </button>

              <button
                onClick={handleSave}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                  isSaved
                    ? 'text-yellow-500 bg-yellow-500/10'
                    : 'text-[var(--text-2)] hover:text-yellow-500 hover:bg-yellow-500/10'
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
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-[var(--text-2)] hover:text-[var(--text)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <Share2 size={20} />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Comments panel */}
          {showComments && (
            <div className="border-t border-[var(--border)] bg-[var(--bg-elevated)]">
              <div className="p-6 space-y-6">
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Komentar ({commentCount})
                </h3>

                {/* Comment list */}
                {comments.length === 0 ? (
                  <p className="text-sm text-[var(--text-muted)]">
                    Belum ada komentar. Jadilah yang pertama berkomentar!
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {comments.map((c: any) => {
                      const commentTime = formatDistanceToNow(new Date(c.created_at), {
                        addSuffix: true,
                        locale: id,
                      });
                      const isOwn = !!user && c.user_id === user.id;
                      return (
                        <li key={c.id} className="flex items-start gap-3">
                          <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-sm font-bold text-white overflow-hidden">
                            {c.profiles?.avatar_url ? (
                              <img
                                src={c.profiles.avatar_url}
                                alt={c.profiles.username || 'User'}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              c.profiles?.username?.charAt(0).toUpperCase() || 'U'
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[var(--text)]">
                                {c.profiles?.username || 'Anonymous'}
                              </span>
                              <span className="text-xs text-[var(--text-muted)]">
                                {commentTime}
                              </span>
                            </div>
                            <p className="text-sm text-[var(--text-2)] whitespace-pre-wrap break-words mt-1">
                              {c.content}
                            </p>
                          </div>
                          {isOwn && (
                            <button
                              onClick={() => handleDeleteComment(c.id)}
                              disabled={deletingCommentId === c.id}
                              aria-label="Hapus komentar"
                              title="Hapus komentar"
                              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Composer */}
                {user ? (
                  <div className="flex items-end gap-2">
                    <textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendComment();
                        }
                      }}
                      rows={1}
                      placeholder="Tulis komentar..."
                      className="input flex-1 resize-none max-h-32"
                    />
                    <button
                      onClick={handleSendComment}
                      disabled={sendingComment || !newComment.trim()}
                      aria-label="Kirim komentar"
                      className="btn btn-primary shrink-0"
                      style={{ padding: '10px 16px' }}
                    >
                      <Send size={16} />
                      <span>Kirim</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-sm text-[var(--text-2)]">
                    <Link href="/login" className="text-[var(--accent)] font-semibold hover:opacity-80">
                      Masuk untuk berkomentar
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}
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
