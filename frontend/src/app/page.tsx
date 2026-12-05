"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronRight,
  Command,
  File,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Paperclip,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
  Zap,
  Pin,
  Pencil,
  Trash2,
  Check,
  Copy,
  Edit2,
  CheckSquare,
  Square,
  Download,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

import AuthScreen from "@/components/AuthScreen";
import {
  clearAuthSession,
  getCurrentUser,
  type AuthUser,
} from "@/lib/auth";
import {
  createConversation,
  getConversations,
  searchConversations,
  renameConversation,
  deleteConversation,
  type Conversation,
} from "@/lib/conversations";
import { getMessages, type ChatMessage } from "@/lib/messages";
import api from "@/lib/api";

const suggestions = [
  {
    icon: FileText,
    title: "Write something",
    description: "Draft emails, articles and more",
  },
  {
    icon: Command,
    title: "Write code",
    description: "Build, debug and understand code",
  },
  {
    icon: ImageIcon,
    title: "Explore ideas",
    description: "Brainstorm something creative",
  },
  {
    icon: Globe,
    title: "Learn something",
    description: "Understand any topic simply",
  },
];

interface Attachment {
  _id?: string;
  originalName: string;
  filename: string;
  url: string;
  mimeType: string;
  size: number;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
}

interface SelectedFile {
  id: string;
  file: File;
  preview?: string;
}

interface PreviewData {
  url: string;
  name: string;
  mimeType: string;
  size?: number;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_SIZE = 25 * 1024 * 1024;
const MAX_PINNED_CHATS = 5;
const PINNED_STORAGE_KEY_PREFIX = "lumina_pinned_conversations";
const PINNED_SNAPSHOTS_STORAGE_KEY_PREFIX = "lumina_pinned_conversation_snapshots";
const LEGACY_PINNED_STORAGE_KEY = "lumina_pinned_conversations";
const LEGACY_PINNED_SNAPSHOTS_STORAGE_KEY = "lumina_pinned_conversation_snapshots";
const THEME_STORAGE_KEY = "lumina_theme";

const ALLOWED_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".txt",
  ".doc",
  ".docx",
];

const API_ROOT = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/api\/?$/, "");

function getAccountStorageScope(user: AuthUser | null): string | null {
  if (!user) return null;

  // Support either Mongo's _id or a normalized id returned by the auth API.
  const account = user as AuthUser & { _id?: string; id?: string };
  const identifier = account._id || account.id || account.email;
  if (!identifier) return null;

  // Encode the identifier so it is safe to use as part of a localStorage key.
  return encodeURIComponent(String(identifier).trim().toLowerCase());
}

function getAttachmentUrl(url: string) {
  if (!url) return "";

  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }

  return `${API_ROOT}${url.startsWith("/") ? "" : "/"}${url}`;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImage(mimeType: string) {
  return mimeType.startsWith("image/");
}

function formatConversationDate(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) return "Today";

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === yesterday.toDateString()) {
    return "Yesterday";
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(now.getDate() - 7);

  if (date >= sevenDaysAgo) return "Previous 7 days";

  return "Older";
}

function mapMessages(messages: ChatMessage[]): Message[] {
  return messages.map((message) => {
    const attachmentMessage = message as ChatMessage & {
      attachments?: Attachment[];
    };

    return {
      id: message._id,
      role: message.sender,
      content: message.content || "",
      attachments: attachmentMessage.attachments || [],
    };
  });
}

export default function Home() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const selectedFilesRef = useRef<SelectedFile[]>([]);

  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] =
    useState<Conversation | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [pinnedSnapshots, setPinnedSnapshots] = useState<Conversation[]>([]);
  const [pinnedStorageLoaded, setPinnedStorageLoaded] = useState(false);
  const [pinnedStorageOwnerScope, setPinnedStorageOwnerScope] = useState<string | null>(null);
  const [pinnedSectionOpen, setPinnedSectionOpen] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [openMenuPosition, setOpenMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedConversationIds, setSelectedConversationIds] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<{ title: string; description: string; confirmLabel: string; tone?: "danger" | "primary"; onConfirm: () => void } | null>(null);
  const [toast, setToast] = useState<{ title: string; message?: string; tone: "success" | "error" | "info" } | null>(null);

  // File/Image Preview modal state
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);

  // Logout confirmation dialog.
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  // Copy feedback state
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);

  const showToast = (title: string, message = "", tone: "success" | "error" | "info" = "success") => {
    setToast({ title, message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Load theme from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "light") {
        setDarkMode(false);
      } else if (savedTheme === "dark") {
        setDarkMode(true);
      }
    } catch (error) {
      console.error("Unable to load theme", error);
    }
  }, []);

  // Toggle theme function
  const toggleTheme = () => {
    setDarkMode((prev) => {
      const nextMode = !prev;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextMode ? "dark" : "light");
      } catch (error) {
        console.error("Unable to save theme", error);
      }
      return nextMode;
    });
  };

  // Pinned conversations are stored separately for each signed-in account.
  // Never read another account's pins or snapshots from shared localStorage keys.
  const accountStorageScope = getAccountStorageScope(user);
  const accountPinnedStorageKey = accountStorageScope
    ? `${PINNED_STORAGE_KEY_PREFIX}:${accountStorageScope}`
    : null;
  const accountPinnedSnapshotsStorageKey = accountStorageScope
    ? `${PINNED_SNAPSHOTS_STORAGE_KEY_PREFIX}:${accountStorageScope}`
    : null;

  useEffect(() => {
    // Clear in-memory pins while logged out or while a different account loads.
    setPinnedIds([]);
    setPinnedSnapshots([]);
    setPinnedStorageLoaded(false);
    setPinnedStorageOwnerScope(null);

    if (!isAuthenticated || !accountStorageScope || !accountPinnedStorageKey || !accountPinnedSnapshotsStorageKey) {
      setPinnedStorageLoaded(true);
      return;
    }

    try {
      const saved = window.localStorage.getItem(accountPinnedStorageKey);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setPinnedIds(
            parsed
              .filter((id): id is string => typeof id === "string")
              .slice(0, MAX_PINNED_CHATS)
          );
        }
      }

      const savedSnapshots = window.localStorage.getItem(accountPinnedSnapshotsStorageKey);
      if (savedSnapshots) {
        const parsedSnapshots: unknown = JSON.parse(savedSnapshots);
        if (Array.isArray(parsedSnapshots)) {
          setPinnedSnapshots(parsedSnapshots as Conversation[]);
        }
      }
    } catch (storageError) {
      console.error("Unable to restore this account's pinned conversations:", storageError);
      setPinnedIds([]);
      setPinnedSnapshots([]);
    } finally {
      setPinnedStorageOwnerScope(accountStorageScope);
      setPinnedStorageLoaded(true);
    }
  }, [isAuthenticated, accountStorageScope, accountPinnedStorageKey, accountPinnedSnapshotsStorageKey]);

  // Persist only to the currently authenticated account's own keys.
  useEffect(() => {
    if (!isAuthenticated || !pinnedStorageLoaded || !accountStorageScope || pinnedStorageOwnerScope !== accountStorageScope || !accountPinnedStorageKey || !accountPinnedSnapshotsStorageKey) {
      return;
    }

    try {
      window.localStorage.setItem(accountPinnedStorageKey, JSON.stringify(pinnedIds));
      window.localStorage.setItem(
        accountPinnedSnapshotsStorageKey,
        JSON.stringify(pinnedSnapshots.filter((item) => pinnedIds.includes(item._id)))
      );
    } catch (storageError) {
      console.error("Unable to save this account's pinned conversations:", storageError);
    }
  }, [
    isAuthenticated,
    pinnedIds,
    pinnedSnapshots,
    pinnedStorageLoaded,
    pinnedStorageOwnerScope,
    accountStorageScope,
    accountPinnedStorageKey,
    accountPinnedSnapshotsStorageKey,
  ]);

  // Remove old unscoped keys. They were shared by every account and cannot
  // safely be assigned to a particular user.
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_PINNED_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_PINNED_SNAPSHOTS_STORAGE_KEY);
    } catch (storageError) {
      console.error("Unable to clean up legacy shared pin storage:", storageError);
    }
  }, []);

  const updateSelectedFiles = (files: SelectedFile[]) => {
    selectedFilesRef.current = files;
    setSelectedFiles(files);
  };

  const clearSelectedFiles = () => {
    selectedFilesRef.current.forEach((item) => {
      if (item.preview) {
        URL.revokeObjectURL(item.preview);
      }
    });

    updateSelectedFiles([]);
  };

  useEffect(() => {
    return () => {
      selectedFilesRef.current.forEach((item) => {
        if (item.preview) {
          URL.revokeObjectURL(item.preview);
        }
      });
    };
  }, []);

  const loadConversations = useCallback(async () => {
    setLoadingConversations(true);

    try {
      const response = await getConversations(1, 100, false);
      const apiConversations = response.conversations || [];
      setConversations((previous) => {
        const byId = new Map<string, Conversation>();
        // API data is authoritative; snapshots fill missing pinned items.
        pinnedSnapshots.forEach((item) => byId.set(item._id, item));
        apiConversations.forEach((item) => byId.set(item._id, item));
        return [...byId.values()].sort((a, b) => {
          const aDate = new Date((a as any).updatedAt || (a as any).createdAt || 0).getTime();
          const bDate = new Date((b as any).updatedAt || (b as any).createdAt || 0).getTime();
          return bDate - aDate;
        });
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load conversations."
      );
    } finally {
      setLoadingConversations(false);
    }
  }, [pinnedSnapshots]);

  // Validate the saved session.
  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      const token = localStorage.getItem("lumina_token");

      if (!token) {
        if (!cancelled) setAuthChecking(false);
        return;
      }

      try {
        const response = await getCurrentUser();

        if (!cancelled) {
          setUser(response.user);
          setIsAuthenticated(true);
        }
      } catch {
        clearAuthSession();

        if (!cancelled) {
          setUser(null);
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    };

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadConversations();
    }
  }, [isAuthenticated, loadConversations]);

  const handleAuthenticated = async () => {
    try {
      const response = await getCurrentUser();
      setUser(response.user);
      setIsAuthenticated(true);
    } catch {
      clearAuthSession();
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  // Actually clear the session after the user confirms.
  const confirmLogout = () => {
    clearSelectedFiles();
    clearAuthSession();

    setUser(null);
    setIsAuthenticated(false);
    setMessages([]);
    setConversations([]);
    setActiveConversation(null);
    setInput("");
    setMobileMenuOpen(false);

    // Clear only in-memory pin state. The signed-in account's scoped
    // localStorage keys remain intact and will be restored on next login.
    setPinnedIds([]);
    setPinnedSnapshots([]);
    setPinnedStorageLoaded(false);
    setPinnedStorageOwnerScope(null);

    setOpenMenuId(null);
    setLogoutDialogOpen(false);
  };

  // Open the confirmation dialog instead of logging out immediately.
  const handleLogout = () => {
    setLogoutDialogOpen(true);
  };

  // Close the logout dialog with Escape.
  useEffect(() => {
    if (!logoutDialogOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setLogoutDialogOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [logoutDialogOpen]);

  // Close preview modal with Escape
  useEffect(() => {
    if (!previewData) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewData(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewData]);

  const selectConversation = async (conversation: Conversation) => {
    clearSelectedFiles();
    setActiveConversation(conversation);
    setMessages([]);
    setError("");
    setMobileMenuOpen(false);
    setOpenMenuId(null);
    setLoadingMessages(true);

    try {
      const response = await getMessages(conversation._id, 1, 100);
      setMessages(mapMessages(response.messages || []));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load messages."
      );
    } finally {
      setLoadingMessages(false);
    }
  };

  const startNewChat = () => {
    clearSelectedFiles();
    setActiveConversation(null);
    setMessages([]);
    setInput("");
    setError("");
    setMobileMenuOpen(false);
    setOpenMenuId(null);
    textareaRef.current?.focus();
  };

  // Pin/unpin with confirmation before removing a pin.
  const togglePin = (conversationId: string) => {
    const alreadyPinned = pinnedIds.includes(conversationId);
    setOpenMenuId(null);
    if (alreadyPinned) {
      const item = conversations.find((conversation) => conversation._id === conversationId);
      setConfirmation({
        title: "Remove from pinned?",
        description: `"${item?.title || "This conversation"}" will move back to your recent conversations.`,
        confirmLabel: "Remove pin",
        tone: "primary",
        onConfirm: () => {
          setPinnedIds((previous) => previous.filter((id) => id !== conversationId));
          setPinnedSnapshots((previous) => previous.filter((item) => item._id !== conversationId));
          setConfirmation(null);
          showToast("Removed from pinned", "Conversation moved to recent chats.");
        },
      });
      return;
    }
    if (pinnedIds.length >= MAX_PINNED_CHATS) {
      showToast("Pin limit reached", "You can pin up to 5 conversations.", "info");
      return;
    }
    const conversation = conversations.find((item) => item._id === conversationId);
    if (conversation) {
      setPinnedSnapshots((previous) => [
        conversation,
        ...previous.filter((item) => item._id !== conversationId),
      ]);
    }
    setPinnedIds((previous) => [...previous, conversationId]);
    showToast("Conversation pinned");
  };

  const toggleConversationSelection = (id: string) => {
    setSelectedConversationIds((previous) => previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id]);
  };

  const selectAllVisible = () => {
    const ids = conversations.map((item) => item._id);
    setSelectedConversationIds((previous) => previous.length === ids.length ? [] : ids);
  };

  const bulkPin = (shouldPin: boolean) => {
    const ids = [...selectedConversationIds];
    if (shouldPin) {
      const newIds = ids.filter((id) => !pinnedIds.includes(id));
      if (pinnedIds.length + newIds.length > MAX_PINNED_CHATS) {
        showToast("Pin limit reached", "Select fewer chats. A maximum of 5 can be pinned.", "info");
        return;
      }
      const snapshots = conversations.filter((item) => newIds.includes(item._id));
      setPinnedSnapshots((previous) => [
        ...snapshots,
        ...previous.filter((item) => !newIds.includes(item._id)),
      ]);
      setPinnedIds((previous) => [...previous, ...newIds]);
      showToast("Chats pinned", `${newIds.length} conversation(s) pinned.`);
    } else {
      const pinnedSelected = ids.filter((id) => pinnedIds.includes(id));
      if (pinnedSelected.length === 0) {
        showToast("No pinned chats selected", "Choose at least one pinned conversation to unpin.", "info");
        return;
      }
      setConfirmation({
        title: "Remove selected pins?",
        description: `Remove ${pinnedSelected.length} selected conversation(s) from pinned?`,
        confirmLabel: "Remove pins",
        onConfirm: () => {
          setPinnedIds((previous) => previous.filter((id) => !pinnedSelected.includes(id)));
          setPinnedSnapshots((previous) => previous.filter((item) => !pinnedSelected.includes(item._id)));
          setConfirmation(null);
          showToast("Pins removed", `${pinnedSelected.length} conversation(s) unpinned.`);
        },
      });
    }
    setSelectedConversationIds([]);
    setMultiSelectMode(false);
  };

  const bulkDelete = () => {
    const ids = [...selectedConversationIds];
    if (!ids.length) return;
    setConfirmation({
      title: `Delete ${ids.length} conversations?`,
      description: "These conversations and their messages will be permanently deleted. This action cannot be undone.",
      confirmLabel: `Delete ${ids.length}`,
      tone: "danger",
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await Promise.all(ids.map((id) => deleteConversation(id)));
          setConversations((previous) => previous.filter((item) => !ids.includes(item._id)));
          setPinnedIds((previous) => previous.filter((id) => !ids.includes(id)));
          setPinnedSnapshots((previous) => previous.filter((item) => !ids.includes(item._id)));
          if (activeConversation && ids.includes(activeConversation._id)) {
            setActiveConversation(null); setMessages([]); setInput("");
          }
          setSelectedConversationIds([]); setMultiSelectMode(false); setConfirmation(null);
          showToast("Conversations deleted", `${ids.length} conversation(s) deleted.`);
        } catch (err) {
          showToast("Delete failed", err instanceof Error ? err.message : "Unable to delete selected conversations.", "error");
          setConfirmation(null);
        } finally { setActionLoading(false); }
      },
    });
  };

  // Rename a conversation using the existing backend API.
  const startRename = (conversation: Conversation) => {
    setRenamingId(conversation._id);
    setRenameValue(conversation.title);
    setOpenMenuId(null);
  };

  // Ask for confirmation before saving a renamed conversation.
  const saveRename = (conversationId: string) => {
    const title = renameValue.trim();

    if (!title) {
      showToast("Name required", "Conversation name cannot be empty.", "error");
      return;
    }

    const currentTitle = conversations.find((item) => item._id === conversationId)?.title || "";
    if (title === currentTitle) {
      setRenamingId(null);
      setRenameValue("");
      showToast("No changes", "The conversation name is unchanged.", "info");
      return;
    }

    setConfirmation({
      title: "Save conversation name?",
      description: `Rename "${currentTitle}" to "${title}"?`,
      confirmLabel: "Save name",
      tone: "primary",
      onConfirm: async () => {
        setActionLoading(true);
        setError("");

        try {
          const response = await renameConversation(conversationId, title);

          setConversations((previous) =>
            previous.map((item) =>
              item._id === conversationId
                ? { ...item, ...response.conversation, title }
                : item
            )
          );

          setPinnedSnapshots((previous) => previous.map((item) =>
            item._id === conversationId ? { ...item, ...response.conversation, title } : item
          ));

          if (activeConversation?._id === conversationId) {
            setActiveConversation((previous) =>
              previous ? { ...previous, title } : previous
            );
          }

          setRenamingId(null);
          setRenameValue("");
          setConfirmation(null);
          showToast("Conversation renamed", `New name: ${title}`);
        } catch (err) {
          setConfirmation(null);
          showToast(
            "Rename failed",
            err instanceof Error ? err.message : "Unable to rename conversation.",
            "error"
          );
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  // Delete confirmation uses the native-styled in-app dialog.
  const handleDeleteConversation = (conversationId: string) => {
    const item = conversations.find((conversation) => conversation._id === conversationId);
    setOpenMenuId(null);
    setConfirmation({
      title: "Delete conversation?",
      description: `"${item?.title || "This conversation"}" and all its messages will be permanently deleted.`,
      confirmLabel: "Delete",
      tone: "danger",
      onConfirm: async () => {
        setActionLoading(true);
        try {
          await deleteConversation(conversationId);
          setConversations((previous) => previous.filter((value) => value._id !== conversationId));
          setPinnedIds((previous) => previous.filter((id) => id !== conversationId));
          setPinnedSnapshots((previous) => previous.filter((item) => item._id !== conversationId));
          if (activeConversation?._id === conversationId) { setActiveConversation(null); setMessages([]); setInput(""); }
          setConfirmation(null);
          showToast("Conversation deleted", "The conversation was removed successfully.");
        } catch (err) {
          setConfirmation(null);
          showToast("Delete failed", err instanceof Error ? err.message : "Unable to delete conversation.", "error");
        } finally { setActionLoading(false); }
      },
    });
  };

  // Validate and add selected files.
  const addFiles = (incomingFiles: FileList | null) => {
    if (!incomingFiles?.length) return;

    const newFiles = Array.from(incomingFiles);
    const currentFiles = selectedFilesRef.current;
    const availableSlots = MAX_FILES - currentFiles.length;

    if (availableSlots <= 0) {
      setError(`You can attach a maximum of ${MAX_FILES} files.`);
      return;
    }

    const accepted: SelectedFile[] = [];
    let validationMessage = "";

    for (const file of newFiles) {
      if (accepted.length >= availableSlots) {
        validationMessage = `You can attach a maximum of ${MAX_FILES} files.`;
        break;
      }

      const extension = `.${file.name.split(".").pop()?.toLowerCase() || ""}`;

      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        validationMessage = `${file.name}: This file type is not supported.`;
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        validationMessage = `${file.name}: File size must be 10 MB or less.`;
        continue;
      }

      const currentTotal = [
        ...currentFiles,
        ...accepted,
      ].reduce((total, item) => total + item.file.size, 0);

      if (currentTotal + file.size > MAX_TOTAL_SIZE) {
        validationMessage = "The total attachment size cannot exceed 25 MB.";
        continue;
      }

      const alreadySelected = [...currentFiles, ...accepted].some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified
      );

      if (alreadySelected) continue;

      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : undefined,
      });
    }

    if (accepted.length) {
      updateSelectedFiles([...currentFiles, ...accepted]);
    }

    setError(validationMessage);
  };

  // Accept file drops anywhere in the application window.
  useEffect(() => {
    const hasFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes("Files");

    const handleWindowDragEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;

      event.preventDefault();
      setIsDragOver(true);
    };

    const handleWindowDragOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;

      event.preventDefault();

      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy";
      }

      setIsDragOver(true);
    };

    const handleWindowDragLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;

      if (
        event.clientX <= 0 ||
        event.clientY <= 0 ||
        event.clientX >= window.innerWidth ||
        event.clientY >= window.innerHeight
      ) {
        setIsDragOver(false);
      }
    };

    const handleWindowDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;

      event.preventDefault();
      setIsDragOver(false);

      addFiles(event.dataTransfer?.files ?? null);
    };

    // Capture events across the entire window, including nested components.
    window.addEventListener("dragenter", handleWindowDragEnter, true);
    window.addEventListener("dragover", handleWindowDragOver, true);
    window.addEventListener("dragleave", handleWindowDragLeave, true);
    window.addEventListener("drop", handleWindowDrop, true);

    return () => {
      window.removeEventListener("dragenter", handleWindowDragEnter, true);
      window.removeEventListener("dragover", handleWindowDragOver, true);
      window.removeEventListener("dragleave", handleWindowDragLeave, true);
      window.removeEventListener("drop", handleWindowDrop, true);
    };
  }, []);

  const removeSelectedFile = (id: string) => {
    const removed = selectedFilesRef.current.find(
      (item) => item.id === id
    );

    if (removed?.preview) {
      URL.revokeObjectURL(removed.preview);
    }

    updateSelectedFiles(
      selectedFilesRef.current.filter((item) => item.id !== id)
    );
  };

  // Send text and attachments using multipart FormData.
  const sendMessage = async () => {
    const content = input.trim();
    const filesToSend = [...selectedFilesRef.current];

    if ((!content && filesToSend.length === 0) || isTyping) return;

    setInput("");
    setError("");
    setIsTyping(true);

    const temporaryId = `temporary-${Date.now()}`;

    const optimisticMessage: Message = {
      id: temporaryId,
      role: "user",
      content,
      attachments: filesToSend.map((item) => ({
        originalName: item.file.name,
        filename: "",
        url: item.preview || "",
        mimeType: item.file.type || "application/octet-stream",
        size: item.file.size,
      })),
    };

    setMessages((previous) => [...previous, optimisticMessage]);

    try {
      let conversation = activeConversation;

      if (!conversation) {
        const created = await createConversation(
          content.slice(0, 45) || "New Chat"
        );

        conversation = created.conversation;

        setActiveConversation(conversation);

        setConversations((previous) => [
          conversation!,
          ...previous.filter((item) => item._id !== conversation!._id),
        ]);
      }

      const formData = new FormData();
      formData.append("content", content);

      filesToSend.forEach((item) => {
        formData.append("attachments", item.file);
      });

      const response = await api.post(
        `/messages/${conversation._id}`,
        formData,
        {
          timeout: 120000,
          headers: {
            "Content-Type": undefined,
          },
        }
      );

      const userMessage = response.data.data.userMessage;
      const assistantMessage = response.data.data.assistantMessage;

      const returnedMessages = [
        userMessage,
        assistantMessage,
      ] as (ChatMessage & { attachments?: Attachment[] })[];

      setMessages((previous) => [
        ...previous.filter((message) => message.id !== temporaryId),
        ...returnedMessages.map((message) => ({
          id: message._id,
          role: message.sender,
          content: message.content || "",
          attachments: message.attachments || [],
        })),
      ]);

      clearSelectedFiles();
      await loadConversations();
    } catch (err) {
      setMessages((previous) =>
        previous.filter((message) => message.id !== temporaryId)
      );

      setInput(content);

      setError(
        err instanceof Error
          ? err.message
          : "Message could not be sent. Please try again."
      );
    } finally {
      setIsTyping(false);
    }
  };

  const handleSearch = async (value: string) => {
    setSearchText(value);

    if (!value.trim()) {
      loadConversations();
      return;
    }

    try {
      const response = await searchConversations(value);
      setConversations(response.conversations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    }
  };

  // Copy message to clipboard
  const handleCopyMessage = async (content: string, messageId: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (err) {
      console.error("Failed to copy", err);
    }
  };

  // Edit user message
  const handleEditMessage = (message: Message) => {
    setInput(message.content);

    // Find the index of the message being edited
    const messageIndex = messages.findIndex((m) => m.id === message.id);

    if (messageIndex !== -1) {
      // Remove this message and any subsequent messages (like the AI's response)
      // to "roll back" the conversation to the point before this message was sent.
      setMessages((prev) => prev.slice(0, messageIndex));
    }

    textareaRef.current?.focus();
  };

  const conversationById = new Map<string, Conversation>();
  pinnedSnapshots.forEach((item) => conversationById.set(item._id, item));
  conversations.forEach((item) => conversationById.set(item._id, item));

  const pinnedConversations = pinnedIds
    .map((id) => conversationById.get(id))
    .filter((item): item is Conversation => Boolean(item));

  const regularConversations = conversations.filter(
    (conversation) => !pinnedIds.includes(conversation._id)
  );

  const bg = darkMode
    ? "bg-[#09090d] text-white"
    : "bg-[#f7f7fa] text-[#20202a]";

  const sidebarBg = darkMode
    ? "bg-[#111116] border-white/[0.07]"
    : "bg-white border-black/[0.07]";

  const muted = "text-zinc-500";
  const subtle = darkMode ? "text-zinc-400" : "text-zinc-600";

  const panel = darkMode
    ? "bg-[#15151b] border-white/[0.08]"
    : "bg-white border-black/[0.08]";

  const groupedConversations = [
    "Today",
    "Yesterday",
    "Previous 7 days",
    "Older",
  ];

  const renderConversationItem = (item: Conversation) => {
    const isPinned = pinnedIds.includes(item._id);
    const isActive = activeConversation?._id === item._id;
    const isRenaming = renamingId === item._id;

    return (
      <div
        key={item._id}
        className={`group relative mb-0.5 rounded-lg ${isActive
            ? darkMode
              ? "bg-white/[0.09]"
              : "bg-black/[0.05]"
            : ""
          }`}
      >
        {multiSelectMode && !isRenaming && (
          <button type="button" onClick={(event) => { event.stopPropagation(); toggleConversationSelection(item._id); }} className="absolute left-1 top-1/2 z-10 -translate-y-1/2 rounded-md p-1 text-violet-400" aria-label={`Select ${item.title}`}>
            {selectedConversationIds.includes(item._id) ? <CheckSquare size={15} /> : <Square size={15} />}
          </button>
        )}
        {isRenaming ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              saveRename(item._id);
            }}
            className="flex items-center gap-1 p-1.5"
          >
            <input
              autoFocus
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              maxLength={100}
              className={`min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs outline-none ${darkMode
                  ? "border-white/10 bg-black/20 text-white"
                  : "border-black/10 bg-white text-zinc-900"
                }`}
            />

            <button
              type="submit"
              disabled={actionLoading}
              className="rounded-md p-1.5 text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-40"
              title="Save name"
            >
              <Check size={14} />
            </button>

            <button
              type="button"
              onClick={() => {
                setRenamingId(null);
                setRenameValue("");
              }}
              className={`rounded-md p-1.5 ${muted} hover:bg-white/10`}
              title="Cancel"
            >
              <X size={14} />
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-1">
            <button
              onClick={() => selectConversation(item)}
              className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg py-2 text-left text-[12px] font-medium transition ${multiSelectMode ? "pl-8 pr-2" : "px-2.5"} ${isActive
                  ? darkMode
                    ? "text-white"
                    : "text-black"
                  : `${subtle} hover:bg-white/[0.05]`
                }`}
            >
              <MessageCircle size={14} className={`shrink-0 ${muted}`} />

              <span className="min-w-0 flex-1 truncate">{item.title}</span>

              {isPinned && (
                <Pin
                  size={12}
                  className="shrink-0 rotate-45 text-violet-400"
                />
              )}
            </button>

            <button
              onClick={(event) => {
                event.stopPropagation();
                if (openMenuId === item._id) {
                  setOpenMenuId(null);
                  setOpenMenuPosition(null);
                  return;
                }
                const rect = event.currentTarget.getBoundingClientRect();
                const menuWidth = 192;
                const menuHeight = 190;
                const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
                const preferredTop = rect.bottom + 6;
                const top = preferredTop + menuHeight > window.innerHeight - 8
                  ? Math.max(8, rect.top - menuHeight - 6)
                  : preferredTop;
                setOpenMenuPosition({ top, left });
                setOpenMenuId(item._id);
              }}
              className={`mr-1 rounded-md p-1.5 transition hover:bg-white/10 ${openMenuId === item._id
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100"
                } ${subtle}`}
              title="Conversation options"
              aria-label={`Options for ${item.title}`}
            >
              <MoreHorizontal size={15} />
            </button>
          </div>
        )}

        {typeof document !== "undefined" && openMenuId === item._id && openMenuPosition && createPortal(
          <AnimatePresence>
            <motion.div
              key={`conversation-menu-${item._id}`}
              initial={{ opacity: 0, y: -5, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -5, scale: 0.97 }}
              style={{ position: "fixed", top: openMenuPosition.top, left: openMenuPosition.left }}
              className={`z-[9999] w-48 overflow-hidden rounded-xl border p-1.5 shadow-2xl ${darkMode
                  ? "border-white/10 bg-[#202029] shadow-black/40"
                  : "border-black/10 bg-white shadow-black/10"
                }`}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <button
                onClick={() => {
                  setMultiSelectMode(true);
                  setSelectedConversationIds((previous) =>
                    previous.includes(item._id) ? previous : [...previous, item._id]
                  );
                  setOpenMenuId(null);
                  setOpenMenuPosition(null);
                  showToast("Selection mode", "Choose more conversations or use the bulk actions.");
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs transition ${darkMode ? "text-zinc-200 hover:bg-white/[0.07]" : "text-zinc-700 hover:bg-black/[0.05]"}`}
              >
                <CheckSquare size={14} />
                Select conversation
              </button>
              <button
                onClick={() => { setOpenMenuId(null); setOpenMenuPosition(null); startRename(item); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs transition ${darkMode ? "text-zinc-200 hover:bg-white/[0.07]" : "text-zinc-700 hover:bg-black/[0.05]"}`}
              >
                <Pencil size={14} /> Rename
              </button>
              <button
                onClick={() => { setOpenMenuId(null); setOpenMenuPosition(null); togglePin(item._id); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs transition ${darkMode ? "text-zinc-200 hover:bg-white/[0.07]" : "text-zinc-700 hover:bg-black/[0.05]"}`}
              >
                <Pin size={14} /> {isPinned ? "Unpin conversation" : "Pin conversation"}
              </button>
              <div className={`my-1 border-t ${darkMode ? "border-white/[0.08]" : "border-black/[0.08]"}`} />
              <button
                onClick={() => { setOpenMenuId(null); setOpenMenuPosition(null); handleDeleteConversation(item._id); }}
                disabled={actionLoading}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-40"
              >
                <Trash2 size={14} /> Delete
              </button>
            </motion.div>
          </AnimatePresence>,
          document.body
        )}
      </div>
    );
  };

  if (authChecking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090d] text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600">
            <Sparkles size={26} />
          </div>

          <div className="flex items-center gap-2 text-sm text-zinc-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-violet-400" />
            Loading your session...
          </div>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <main
      className={`flex h-[100dvh] overflow-hidden ${bg}`}
      onClick={() => {
        if (openMenuId) setOpenMenuId(null);
      }}
    >
      {/* macOS-style logout confirmation dialog */}
      <AnimatePresence>
        {logoutDialogOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLogoutDialogOpen(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(event) => event.stopPropagation()}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="logout-title"
              aria-describedby="logout-description"
              className={`w-full max-w-[360px] overflow-hidden rounded-[22px] border p-6 shadow-2xl ${darkMode
                  ? "border-white/10 bg-[#202027] text-white shadow-black/50"
                  : "border-black/10 bg-white text-zinc-900 shadow-black/20"
                }`}
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-400">
                <LogOut size={25} />
              </div>

              <h2
                id="logout-title"
                className="text-center text-lg font-semibold tracking-tight"
              >
                Sign out of Lumina AI?
              </h2>

              <p
                id="logout-description"
                className={`mt-2 text-center text-[13px] leading-6 ${darkMode ? "text-zinc-400" : "text-zinc-500"
                  }`}
              >
                Are you sure you want to sign out? You will need to log in
                again to access your conversations.
              </p>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setLogoutDialogOpen(false)}
                  className={`flex-1 rounded-xl border px-4 py-2.5 text-[13px] font-medium transition active:scale-[0.97] ${darkMode
                      ? "border-white/10 bg-white/[0.05] text-zinc-200 hover:bg-white/10"
                      : "border-black/10 bg-black/[0.03] text-zinc-700 hover:bg-black/[0.07]"
                    }`}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={confirmLogout}
                  className="flex-1 rounded-xl bg-red-500 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-red-500/20 transition hover:bg-red-600 active:scale-[0.97]"
                >
                  Log Out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* iOS-inspired action confirmation */}
      <AnimatePresence>
        {confirmation && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !actionLoading && setConfirmation(null)} className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md">
            <motion.div initial={{ opacity: 0, scale: 0.94, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: 8 }} onClick={(event) => event.stopPropagation()} role="alertdialog" aria-modal="true" className={`w-full max-w-[360px] rounded-[22px] border p-6 shadow-2xl ${darkMode ? "border-white/10 bg-[#202027] text-white" : "border-black/10 bg-white text-zinc-900"}`}>
              <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${confirmation.tone === "danger" ? "bg-red-500/10 text-red-400" : "bg-violet-500/10 text-violet-400"}`}>
                {confirmation.tone === "danger" ? <Trash2 size={22} /> : <Pin size={22} />}
              </div>
              <h2 className="text-center text-base font-semibold">{confirmation.title}</h2>
              <p className={`mt-2 text-center text-[12px] leading-6 ${darkMode ? "text-zinc-400" : "text-zinc-500"}`}>{confirmation.description}</p>
              <div className="mt-6 flex gap-3">
                <button type="button" disabled={actionLoading} onClick={() => setConfirmation(null)} className={`flex-1 rounded-xl border px-3 py-2.5 text-[12px] font-medium ${darkMode ? "border-white/10 bg-white/[0.05] text-zinc-200" : "border-black/10 bg-black/[0.03] text-zinc-700"}`}>Cancel</button>
                <button type="button" disabled={actionLoading} onClick={() => confirmation.onConfirm()} className={`flex-1 rounded-xl px-3 py-2.5 text-[12px] font-semibold text-white disabled:opacity-50 ${confirmation.tone === "danger" ? "bg-red-500 hover:bg-red-600" : "bg-violet-600 hover:bg-violet-700"}`}>{actionLoading ? "Please wait..." : confirmation.confirmLabel}</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* macOS/iOS-style toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div initial={{ opacity: 0, y: -18, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -12, scale: 0.97 }} className="fixed left-1/2 top-4 z-[130] w-[min(92vw,360px)] -translate-x-1/2">
            <div className={`flex items-center gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${darkMode ? "border-white/10 bg-[#22222beF] text-white" : "border-black/10 bg-white/95 text-zinc-900"}`}>
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${toast.tone === "error" ? "bg-red-500/15 text-red-400" : toast.tone === "success" ? "bg-emerald-500/15 text-emerald-400" : "bg-violet-500/15 text-violet-400"}`}>{toast.tone === "error" ? <X size={16} /> : <Check size={16} />}</div>
              <div className="min-w-0 flex-1"><p className="text-[12px] font-semibold">{toast.title}</p>{toast.message && <p className={`mt-0.5 text-[10px] ${muted}`}>{toast.message}</p>}</div>
              <button type="button" onClick={() => setToast(null)} className={`rounded-lg p-1 ${muted}`} aria-label="Dismiss notification"><X size={14} /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* File Preview Modal */}
      <AnimatePresence>
        {previewData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewData(null)}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-8"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(event) => event.stopPropagation()}
              className="relative flex max-h-full w-full max-w-5xl flex-col items-center justify-center"
            >
              {/* Close Button */}
              <button
                onClick={() => setPreviewData(null)}
                className="absolute -right-2 -top-12 rounded-full bg-white/10 p-2.5 text-white backdrop-blur-md transition hover:bg-white/20 sm:-right-4"
                aria-label="Close preview"
              >
                <X size={20} />
              </button>

              {isImage(previewData.mimeType) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewData.url}
                  alt={previewData.name}
                  className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl"
                />
              ) : (
                <div className={`flex w-full max-w-sm flex-col items-center justify-center rounded-3xl border p-10 shadow-2xl ${darkMode ? "border-white/10 bg-[#202027]" : "border-black/10 bg-white"}`}>
                  <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400">
                    <File size={48} />
                  </div>
                  <h3 className="mb-2 text-center text-lg font-semibold">{previewData.name}</h3>
                  {previewData.size && (
                    <p className={`mb-8 text-sm ${muted}`}>{formatFileSize(previewData.size)}</p>
                  )}
                  <a
                    href={previewData.url}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-violet-700"
                  >
                    <Download size={16} />
                    Download File
                  </a>
                </div>
              )}

              {isImage(previewData.mimeType) && (
                <p className="mt-4 text-center text-sm font-medium text-white/80">
                  {previewData.name}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <AnimatePresence initial={false}>
        {(sidebarOpen || mobileMenuOpen) && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{
              width: mobileMenuOpen ? 285 : 265,
              opacity: 1,
            }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            onClick={(event) => event.stopPropagation()}
            className={`${sidebarBg} fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col overflow-hidden border-r md:relative`}
          >
            <div className="flex h-[68px] shrink-0 items-center justify-between px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-indigo-500/20">
                  <Sparkles size={18} className="text-white" />
                </div>

                <div>
                  <h1 className="text-[14px] font-semibold tracking-tight">
                    Lumina AI
                  </h1>
                  <p className={`text-[10px] ${muted}`}>
                    YOUR AI COMPANION
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setMobileMenuOpen(false);
                }}
                className={`rounded-lg p-2 ${subtle} hover:bg-white/10`}
                aria-label="Close sidebar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="px-3 pb-3">
              <button
                onClick={startNewChat}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-[13px] font-medium text-white shadow-lg shadow-indigo-600/15 transition hover:brightness-110 active:scale-[0.98]"
              >
                <Plus size={16} />
                New chat
              </button>
            </div>

            <div className="px-3 pb-3">
              {searchOpen ? (
                <div className={`flex h-9 items-center gap-2 rounded-lg border px-3 ${panel}`}>
                  <Search size={14} className={muted} />

                  <input
                    autoFocus
                    value={searchText}
                    onChange={(event) => handleSearch(event.target.value)}
                    placeholder="Search chats"
                    className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-zinc-500"
                  />

                  <button
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchText("");
                      loadConversations();
                    }}
                    aria-label="Close search"
                  >
                    <X size={14} className={muted} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setSearchOpen(true)}
                  className={`flex h-9 w-full items-center gap-3 rounded-lg px-3 text-[13px] ${subtle} transition hover:bg-white/[0.06]`}
                >
                  <Search size={15} />
                  Search chats
                </button>
              )}
            </div>

            <div className="px-3 pb-2 flex items-center gap-2">
              <button type="button" onClick={() => { setMultiSelectMode((value) => !value); setSelectedConversationIds([]); setOpenMenuId(null); }} className={`rounded-lg px-2.5 py-1.5 text-[11px] transition ${multiSelectMode ? "bg-violet-500/15 text-violet-400" : subtle + " hover:bg-white/[0.06]"}`}>
                {multiSelectMode ? "Cancel selection" : "Select chats"}
              </button>
              {multiSelectMode && <button type="button" onClick={selectAllVisible} className={`ml-auto text-[11px] ${subtle}`}>{selectedConversationIds.length === conversations.length ? "Deselect all" : "Select all"}</button>}
            </div>
            {multiSelectMode && selectedConversationIds.length > 0 && (
              <div className={`mx-3 mb-2 rounded-xl border p-2 ${panel}`}>
                <p className={`mb-2 px-1 text-[10px] ${muted}`}>{selectedConversationIds.length} selected</p>
                <div className="grid grid-cols-3 gap-1">
                  <button type="button" onClick={() => bulkPin(true)} className="rounded-lg bg-violet-500/10 px-2 py-2 text-[10px] text-violet-400">Pin</button>
                  <button type="button" onClick={() => bulkPin(false)} className="rounded-lg bg-violet-500/10 px-2 py-2 text-[10px] text-violet-400">Unpin</button>
                  <button type="button" onClick={bulkDelete} className="rounded-lg bg-red-500/10 px-2 py-2 text-[10px] text-red-400">Delete</button>
                </div>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto px-3">
              {/* Pinned conversations — collapsible, like ChatGPT's sidebar. */}
              {pinnedConversations.length > 0 && (
                <section className="mb-5">
                  <button
                    type="button"
                    onClick={() => setPinnedSectionOpen((isOpen) => !isOpen)}
                    aria-expanded={pinnedSectionOpen}
                    aria-controls="pinned-conversations-list"
                    className={`mb-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-[0.13em] ${muted} transition hover:bg-white/[0.05] hover:text-zinc-300`}
                    title={pinnedSectionOpen ? "Collapse pinned conversations" : "Expand pinned conversations"}
                  >
                    <ChevronRight
                      size={13}
                      className={`shrink-0 transition-transform duration-200 ${pinnedSectionOpen ? "rotate-90" : "rotate-0"}`}
                    />
                    <Pin size={12} className="rotate-45 text-violet-400" />
                    <span>Pinned</span>
                    <span className="ml-auto tabular-nums">
                      {pinnedConversations.length}/{MAX_PINNED_CHATS}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {pinnedSectionOpen && (
                      <motion.div
                        id="pinned-conversations-list"
                        key="pinned-conversations-list"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeInOut" }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-0.5 pb-1">
                          {pinnedConversations.map(renderConversationItem)}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </section>
              )}

              <div
                className={`mb-3 flex items-center gap-2 px-2 text-[10px] font-semibold uppercase tracking-[0.13em] ${muted}`}
              >
                <History size={13} />
                Recent conversations
              </div>

              {loadingConversations ? (
                <p className={`px-2 py-4 text-xs ${muted}`}>
                  Loading conversations...
                </p>
              ) : conversations.length === 0 ? (
                <p className={`px-2 py-4 text-xs leading-5 ${muted}`}>
                  No conversations yet. Start a new chat to get started.
                </p>
              ) : (
                groupedConversations.map((group) => {
                  const items = regularConversations.filter(
                    (item) =>
                      formatConversationDate(item.updatedAt) === group
                  );

                  if (!items.length) return null;

                  return (
                    <div key={group} className="mb-4">
                      <p className={`mb-1.5 px-2 text-[10px] ${muted}`}>
                        {group}
                      </p>

                      <div className="space-y-0.5">
                        {items.map(renderConversationItem)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>


            <button
              onClick={toggleTheme}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] ${subtle} transition hover:bg-white/[0.06]`}
            >
              {darkMode ? <Sun size={15} /> : <Moon size={15} />}
              {darkMode ? "Light appearance" : "Dark appearance"}

              <span className={`ml-auto text-[10px] ${muted}`}>
                {darkMode ? "Dark" : "Light"}
              </span>
            </button>

            <div className={`mt-2 flex items-center gap-2.5 rounded-xl border p-2.5 ${panel}`}>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-600 text-xs font-semibold text-white">
                {user?.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  user?.name?.charAt(0).toUpperCase() || "U"
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold">
                  {user?.name || "User"}
                </p>

                <p className={`truncate text-[10px] ${muted}`}>
                  {user?.email || ""}
                </p>
              </div>

              <button
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-400"
              >
                <LogOut size={15} />
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main content */}
      <section className="relative flex min-w-0 flex-1 flex-col">
        <header
          className={`flex h-[64px] shrink-0 items-center justify-between border-b px-4 sm:px-6 ${darkMode ? "border-white/[0.07]" : "border-black/[0.07]"
            }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className={`hidden rounded-lg p-2 transition hover:bg-white/10 md:block ${subtle}`}
                aria-label="Open sidebar"
              >
                <ChevronRight size={17} />
              </button>
            )}

            <button
              onClick={() => setMobileMenuOpen(true)}
              className={`rounded-lg p-2 transition hover:bg-white/10 md:hidden ${subtle}`}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold">
                {activeConversation?.title || "New chat"}
              </div>

              <div className={`mt-0.5 flex items-center gap-1.5 text-[10px] ${muted}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                AI assistant
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={startNewChat}
              className={`hidden items-center gap-2 rounded-lg border px-3 py-2 text-[11px] transition hover:bg-white/10 sm:flex ${panel}`}
            >
              <Plus size={13} />
              New chat
            </button>

            <button
              onClick={toggleTheme}
              className={`rounded-lg p-2.5 transition hover:bg-white/10 ${subtle}`}
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button
              onClick={handleLogout}
              className={`rounded-lg p-2.5 transition hover:bg-white/10 ${subtle}`}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* Chat messages */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {loadingMessages ? (
            <div className={`flex flex-1 items-center justify-center text-xs ${muted}`}>
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="flex min-h-full flex-1 flex-col items-center justify-center px-5 py-10">
              <motion.div
                initial={{ opacity: 0, y: 15, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="mb-6 flex h-[68px] w-[68px] items-center justify-center rounded-[22px] border border-violet-400/20 bg-gradient-to-br from-violet-500/20 to-indigo-500/10 shadow-2xl shadow-violet-500/10"
              >
                <Sparkles size={30} className="text-violet-400" />
              </motion.div>

              <div className="text-center">
                <p className={`mb-3 text-[10px] font-semibold uppercase tracking-[0.25em] ${muted}`}>
                  YOUR INTELLIGENT ASSISTANT
                </p>

                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  What can I help you{" "}
                  <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
                    explore?
                  </span>
                </h2>

                <p className={`mx-auto mt-3 max-w-md text-[13px] leading-6 ${subtle}`}>
                  Ask questions, discover ideas, write code, or work through
                  something complex. Let&apos;s make something amazing.
                </p>
              </div>

              <div className="mt-9 grid w-full max-w-[620px] grid-cols-1 gap-2.5 sm:grid-cols-2">
                {suggestions.map((suggestion) => {
                  const Icon = suggestion.icon;

                  return (
                    <button
                      key={suggestion.title}
                      onClick={() => setInput(suggestion.title + ": ")}
                      className={`group flex items-center gap-3 rounded-xl border p-3.5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-violet-500/30 ${panel}`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400 transition group-hover:bg-violet-500/20">
                        <Icon size={17} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold">
                          {suggestion.title}
                        </p>

                        <p className={`mt-1 text-[10px] ${muted}`}>
                          {suggestion.description}
                        </p>
                      </div>

                      <ChevronRight
                        size={15}
                        className={`ml-auto shrink-0 ${muted} opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-7 sm:px-8">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`group flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"
                    }`}
                >
                  {message.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600">
                      <Sparkles size={15} className="text-white" />
                    </div>
                  )}

                  <div className="relative flex items-start">
                    <div
                      className={`max-w-[85%] min-w-0 rounded-2xl px-4 py-3 text-[13px] leading-7 ${message.role === "user"
                          ? "rounded-br-md bg-violet-600 text-white"
                          : panel + " border"
                        }`}
                    >
                      {message.attachments && message.attachments.length > 0 && (
                        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {message.attachments.map((attachment, index) => {
                            const url = getAttachmentUrl(attachment.url);
                            const isImg = isImage(attachment.mimeType);

                            return (
                              <button
                                type="button"
                                key={
                                  attachment._id ||
                                  `${attachment.filename}-${index}`
                                }
                                onClick={() => setPreviewData({
                                  url,
                                  name: attachment.originalName,
                                  mimeType: attachment.mimeType,
                                  size: attachment.size
                                })}
                                className={`min-w-0 overflow-hidden rounded-xl border text-left transition hover:opacity-90 ${message.role === "user"
                                    ? "border-white/20 bg-white/10"
                                    : darkMode
                                      ? "border-white/10 bg-black/10"
                                      : "border-black/10 bg-black/[0.03]"
                                  }`}
                              >
                                {isImg && attachment.url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={url}
                                    alt={attachment.originalName}
                                    className="max-h-56 w-full object-contain"
                                  />
                                ) : (
                                  <div className="flex items-center gap-2.5 p-3">
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                                      <File size={18} />
                                    </div>

                                    <div className="min-w-0">
                                      <p className="truncate text-[11px] font-medium">
                                        {attachment.originalName}
                                      </p>

                                      <p className="text-[10px] opacity-70">
                                        {formatFileSize(attachment.size)}
                                      </p>
                                    </div>
                                  </div>
                                )}

                                {isImg && (
                                  <p className="truncate px-2 pb-2 text-[10px] opacity-75">
                                    {attachment.originalName}
                                  </p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {message.content && (
                        <div className="min-w-0 break-words">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              h1: ({ children }) => (
                                <h1 className="mb-4 mt-5 text-2xl font-bold tracking-tight first:mt-0">
                                  {children}
                                </h1>
                              ),
                              h2: ({ children }) => (
                                <h2 className="mb-3 mt-5 text-xl font-semibold tracking-tight first:mt-0">
                                  {children}
                                </h2>
                              ),
                              h3: ({ children }) => (
                                <h3 className="mb-2 mt-4 text-base font-semibold first:mt-0">
                                  {children}
                                </h3>
                              ),
                              p: ({ children }) => (
                                <p className="mb-3 leading-7 last:mb-0">
                                  {children}
                                </p>
                              ),
                              strong: ({ children }) => (
                                <strong className="font-semibold">
                                  {children}
                                </strong>
                              ),
                              ul: ({ children }) => (
                                <ul className="mb-4 ml-5 list-disc space-y-1.5">
                                  {children}
                                </ul>
                              ),
                              ol: ({ children }) => (
                                <ol className="mb-4 ml-5 list-decimal space-y-1.5">
                                  {children}
                                </ol>
                              ),
                              li: ({ children }) => (
                                <li className="pl-1 leading-7">{children}</li>
                              ),
                              blockquote: ({ children }) => (
                                <blockquote className="my-4 border-l-2 border-violet-400 pl-4 text-zinc-400">
                                  {children}
                                </blockquote>
                              ),
                              a: ({ children, href }) => (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-violet-400 underline decoration-violet-400/40 underline-offset-4 hover:text-violet-300"
                                >
                                  {children}
                                </a>
                              ),
                              hr: () => (
                                <hr className="my-5 border-white/10" />
                              ),
                              table: ({ children }) => (
                                <div className="my-4 max-w-full overflow-x-auto rounded-xl border border-white/10">
                                  <table className="w-full border-collapse text-left text-xs">
                                    {children}
                                  </table>
                                </div>
                              ),
                              th: ({ children }) => (
                                <th className="border-b border-white/10 bg-white/[0.06] px-3 py-2 font-semibold">
                                  {children}
                                </th>
                              ),
                              td: ({ children }) => (
                                <td className="border-b border-white/[0.06] px-3 py-2">
                                  {children}
                                </td>
                              ),
                              code: ({ children, className }) => {
                                const isBlock =
                                  Boolean(className?.includes("language-"));

                                if (isBlock) {
                                  const language =
                                    className?.replace("language-", "") || "text";

                                  return (
                                    <SyntaxHighlighter
                                      language={language}
                                      style={oneDark}
                                      customStyle={{
                                        margin: "12px 0",
                                        borderRadius: "12px",
                                        fontSize: "12px",
                                        padding: "16px",
                                        background: darkMode
                                          ? "#0c0c12"
                                          : "#20202a",
                                      }}
                                      wrapLongLines
                                    >
                                      {String(children).replace(/\n$/, "")}
                                    </SyntaxHighlighter>
                                  );
                                }

                                return (
                                  <code className="rounded-md bg-black/10 px-1.5 py-0.5 font-mono text-[0.9em] text-violet-300">
                                    {children}
                                  </code>
                                );
                              },
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>

                    {/* Hover Action Icons: Copy & Edit */}
                    <div className="absolute right-0 top-0 flex -translate-y-1/2 translate-x-2 items-center gap-1 rounded-lg border border-white/10 bg-[#17171e] p-1 opacity-0 shadow-lg transition-all group-hover:opacity-100">
                      <button
                        onClick={() => handleCopyMessage(message.content, message.id)}
                        className="rounded-md p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                        title="Copy message"
                      >
                        {copiedMessageId === message.id ? (
                          <Check size={14} className="text-emerald-400" />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                      {message.role === "user" && (
                        <button
                          onClick={() => handleEditMessage(message)}
                          className="rounded-md p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                          title="Edit message"
                        >
                          <Edit2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600">
                    <Sparkles size={15} className="text-white" />
                  </div>

                  <div className={`rounded-xl border px-4 py-3 ${panel}`}>
                    <div className="flex gap-1.5">
                      {[0, 1, 2].map((dot) => (
                        <span
                          key={dot}
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400"
                          style={{ animationDelay: `${dot * 150}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Error message */}
        {error && (
          <div className="mx-auto mb-2 w-full max-w-3xl px-4">
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}

              <button
                onClick={() => setError("")}
                className="ml-2 underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Message composer */}
        <div className="shrink-0 px-4 pb-4 pt-2 sm:px-6 sm:pb-6">
          <div className="mx-auto w-full max-w-3xl">
            <div
              onDragEnter={(event) => {
                event.preventDefault();
                if (event.dataTransfer.types.includes("Files")) setIsDragOver(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragOver(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragOver(false);
                addFiles(event.dataTransfer.files);
              }}
              className={`relative w-full rounded-[24px] border p-3 shadow-xl transition focus-within:border-violet-500/50 focus-within:ring-2 focus-within:ring-violet-500/10 ${darkMode
                  ? "border-white/10 bg-[#17171e] shadow-black/20"
                  : "border-black/10 bg-white shadow-black/5"
                }`}
            >
              <AnimatePresence>
                {isDragOver && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-[24px] border-2 border-dashed border-violet-500 bg-violet-500/10 backdrop-blur-[2px]"
                  >
                    <div className="flex flex-col items-center gap-2 text-center text-violet-500">
                      <File size={28} />
                      <span className="text-sm font-semibold">Drop files to attach</span>
                      <span className="text-[11px]">Up to {MAX_FILES} files · 10 MB each</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Hidden file selectors */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.doc,.docx"
                className="hidden"
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />

              <input
                ref={imageInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  addFiles(event.target.files);
                  event.target.value = "";
                }}
              />

              {/* Selected attachment previews */}
              {selectedFiles.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-2 px-1">
                  {selectedFiles.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setPreviewData({
                        url: item.preview || "",
                        name: item.file.name,
                        mimeType: item.file.type,
                        size: item.file.size
                      })}
                      className={`group relative flex max-w-full cursor-pointer items-center gap-2 overflow-hidden rounded-xl border p-2 transition hover:opacity-80 ${darkMode
                          ? "border-white/10 bg-white/[0.04]"
                          : "border-black/10 bg-black/[0.025]"
                        }`}
                    >
                      {item.preview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.preview}
                          alt={item.file.name}
                          className="h-12 w-12 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400">
                          <FileText size={20} />
                        </div>
                      )}

                      <div className="min-w-0 pr-5">
                        <p className="max-w-[150px] truncate text-[11px] font-medium">
                          {item.file.name}
                        </p>

                        <p className={`mt-1 text-[10px] ${muted}`}>
                          {formatFileSize(item.file.size)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSelectedFile(item.id);
                        }}
                        disabled={isTyping}
                        className="absolute right-1.5 top-1.5 rounded-full bg-black/40 p-1 text-white opacity-70 transition hover:opacity-100 disabled:opacity-30"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Message Lumina AI..."
                rows={2}
                className={`block min-h-[54px] max-h-40 w-full resize-none rounded-xl border-0 bg-transparent px-2 py-2 text-[13px] outline-none ring-0 placeholder:text-zinc-500 focus:border-0 focus:outline-none focus:ring-0 ${darkMode ? "text-white" : "text-zinc-900"
                  }`}
              />

              <div className="flex w-full items-center justify-between px-1 pt-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={`rounded-lg p-2 transition hover:bg-white/10 ${muted}`}
                    aria-label="Attach file"
                    title="Attach file"
                    type="button"
                    disabled={isTyping || selectedFiles.length >= MAX_FILES}
                  >
                    <Paperclip size={16} />
                  </button>

                  <button
                    onClick={() => imageInputRef.current?.click()}
                    className={`rounded-lg p-2 transition hover:bg-white/10 ${muted}`}
                    aria-label="Attach image"
                    title="Attach image"
                    type="button"
                    disabled={isTyping || selectedFiles.length >= MAX_FILES}
                  >
                    <ImageIcon size={16} />
                  </button>

                  <span className={`hidden text-[10px] sm:inline ${muted}`}>
                    {selectedFiles.length}/{MAX_FILES} files
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`hidden text-[10px] sm:inline ${muted}`}>
                    Enter to send
                  </span>

                  <button
                    onClick={sendMessage}
                    disabled={
                      (!input.trim() && selectedFiles.length === 0) ||
                      isTyping
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Send message"
                    type="button"
                  >
                    <ArrowUp size={18} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
``