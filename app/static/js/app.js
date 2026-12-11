/**
 * AI Circle — Workspace UI, Markdown Rendering, Sharing & Real-Time Collaboration
 * Connects to Flask /chat APIs and Socket.IO rooms for private, collaborative,
 * and read-only shared conversations.
 */

document.addEventListener("DOMContentLoaded", () => {
    const appShell = document.getElementById("aicAppShell");
    const backdrop = document.getElementById("aicSidebarBackdrop");
    const collapseIcon = document.querySelector("[data-collapse-icon]");
    const chatCanvas = document.getElementById("aicChatCanvas");
    const heroWrap = document.getElementById("aicHeroWrap");
    const chatView = document.getElementById("aicChatView");
    const conversationTitleEl = document.getElementById("aicConversationTitle");
    const conversationModelEl = document.getElementById("aicConversationModel");
    const shareStateBadgeEl = document.getElementById("aicShareStateBadge");
    const participantsStripEl = document.getElementById("aicParticipantsStrip");
    const openShareBtn = document.getElementById("aicOpenShareBtn");
    const readOnlyBannerEl = document.getElementById("aicReadOnlyBanner");
    const messagesListEl = document.getElementById("aicChatMessages");
    const pinnedChatsSectionEl = document.getElementById("aicPinnedChatsSection");
    const pinnedChatsListEl = document.getElementById("aicPinnedChatsList");
    const recentChatsListEl = document.getElementById("aicRecentChatsList");
    const emptyRecentEl = document.getElementById("aicEmptyRecent");
    const emptyRecentTextEl = document.getElementById("aicEmptyRecentText");
    const sidebarSearchInputEl = document.getElementById("aicSidebarSearchInput");
    const sidebarClearSearchBtnEl = document.getElementById("aicSidebarClearSearchBtn");
    const sidebarSearchLoadingEl = document.getElementById("aicSidebarSearchLoading");
    const sidebarSearchPanelEl = document.getElementById("aicSidebarSearchPanel");
    const sidebarSearchPanelClearEl = document.getElementById("aicSidebarSearchPanelClear");
    const sidebarSearchCountEl = document.getElementById("aicSidebarSearchCount");
    const sidebarSearchErrorEl = document.getElementById("aicSidebarSearchError");
    const sidebarSearchResultsEl = document.getElementById("aicSidebarSearchResults");
    const sidebarSearchEmptyEl = document.getElementById("aicSidebarSearchEmpty");
    const sidebarSearchLoadMoreBtnEl = document.getElementById("aicSidebarSearchLoadMoreBtn");
    const sidebarListsWrapEl = document.getElementById("aicSidebarListsWrap");
    const chatFilterAllBtnEl = document.getElementById("aicChatFilterAll");
    const chatFilterFavoritesBtnEl = document.getElementById("aicChatFilterFavorites");
    const chatFilterArchivedBtnEl = document.getElementById("aicChatFilterArchived");
    const chatFilterTrashBtnEl = document.getElementById("aicChatFilterTrash");
    const sidebarFoldersListEl = document.getElementById("aicSidebarFoldersList");
    const newFolderBtnEl = document.getElementById("aicNewFolderBtn");
    const convContextMenuEl = document.getElementById("aicConvContextMenu");
    const headerPinBtnEl = document.getElementById("aicHeaderPinBtn");
    const headerFavoriteBtnEl = document.getElementById("aicHeaderFavoriteBtn");
    const headerArchiveBtnEl = document.getElementById("aicHeaderArchiveBtn");
    const headerTrashBtnEl = document.getElementById("aicHeaderTrashBtn");
    const headerRenameBtnEl = document.getElementById("aicHeaderRenameBtn");
    const headerExportBtnEl = document.getElementById("aicHeaderExportBtn");
    const headerInstructionsBtnEl = document.getElementById("aicHeaderInstructionsBtn");
    const headerInstructionsDotEl = document.getElementById("aicHeaderInstructionsDot");
    const instructionsActiveBadgeEl = document.getElementById("aicInstructionsActiveBadge");
    const archivedBannerEl = document.getElementById("aicArchivedBanner");
    const trashBannerEl = document.getElementById("aicTrashBanner");
    const bannerRestoreArchiveBtnEl = document.getElementById("aicBannerRestoreArchiveBtn");
    const bannerRestoreTrashBtnEl = document.getElementById("aicBannerRestoreTrashBtn");
    const bannerDeletePermanentBtnEl = document.getElementById("aicBannerDeletePermanentBtn");

    // Conversation Organization Modals
    const renameConvModalEl = document.getElementById("aicRenameConvModal");
    const renameConvFormEl = document.getElementById("aicRenameConvForm");
    const renameConvInputEl = document.getElementById("aicRenameConvInput");
    const renameConvErrorEl = document.getElementById("aicRenameConvError");
    const folderModalEl = document.getElementById("aicFolderModal");
    const folderModalTitleEl = document.getElementById("aicFolderModalLabel");
    const folderFormEl = document.getElementById("aicFolderForm");
    const folderNameInputEl = document.getElementById("aicFolderNameInput");
    const folderErrorEl = document.getElementById("aicFolderError");
    const deleteFolderModalEl = document.getElementById("aicDeleteFolderModal");
    const deleteFolderNameTextEl = document.getElementById("aicDeleteFolderNameText");
    const deleteFolderErrorEl = document.getElementById("aicDeleteFolderError");
    const confirmDeleteFolderBtnEl = document.getElementById("aicConfirmDeleteFolderBtn");
    const moveFolderModalEl = document.getElementById("aicMoveFolderModal");
    const moveFolderConvLabelEl = document.getElementById("aicMoveFolderConvLabel");
    const moveFolderOptionsListEl = document.getElementById("aicMoveFolderOptionsList");
    const moveFolderErrorEl = document.getElementById("aicMoveFolderError");
    const exportConvModalEl = document.getElementById("aicExportConvModal");
    const exportConvTitleLabelEl = document.getElementById("aicExportConvTitleLabel");
    const exportConvStatusEl = document.getElementById("aicExportConvStatus");
    const exportConvErrorEl = document.getElementById("aicExportConvError");
    const permanentDeleteModalEl = document.getElementById("aicPermanentDeleteModal");
    const permanentDeleteConvTitleEl = document.getElementById("aicPermanentDeleteConvTitle");
    const permanentDeleteErrorEl = document.getElementById("aicPermanentDeleteError");
    const confirmPermanentDeleteBtnEl = document.getElementById("aicConfirmPermanentDeleteBtn");

    // AI Instructions Modal Elements
    const instructionsModalEl = document.getElementById("aicInstructionsModal");
    const instructionsConvTitleEl = document.getElementById("aicInstructionsConvTitle");
    const instructionsCollabNoticeEl = document.getElementById("aicInstructionsCollabNotice");
    const instructionsPresetsWrapEl = document.getElementById("aicInstructionsPresetsWrap");
    const instructionsPresetsListEl = document.getElementById("aicInstructionsPresetsList");
    const instructionsTextEl = document.getElementById("aicInstructionsText");
    const instructionsCharCountEl = document.getElementById("aicInstructionsCharCount");
    const instructionsErrorEl = document.getElementById("aicInstructionsError");
    const clearInstructionsBtnEl = document.getElementById("aicClearInstructionsBtn");
    const resetInstructionsBtnEl = document.getElementById("aicResetInstructionsBtn");
    const saveInstructionsBtnEl = document.getElementById("aicSaveInstructionsBtn");

    // Saved Messages & Personal Notes Elements (Phase 2)
    const navSavedMessagesBtnEl = document.getElementById("aicNavSavedMessagesBtn");
    const chatFilterSavedBtnEl = document.getElementById("aicChatFilterSaved");
    const savedMessagesViewEl = document.getElementById("aicSavedMessagesView");
    const closeSavedViewBtnEl = document.getElementById("aicCloseSavedViewBtn");
    const savedSearchInputEl = document.getElementById("aicSavedSearchInput");
    const savedClearSearchBtnEl = document.getElementById("aicSavedClearSearchBtn");
    const savedRoleFilterEl = document.getElementById("aicSavedRoleFilter");
    const savedNoteFilterEl = document.getElementById("aicSavedNoteFilter");
    const savedSortSelectEl = document.getElementById("aicSavedSortSelect");
    const savedLoadingEl = document.getElementById("aicSavedLoading");
    const savedEmptyEl = document.getElementById("aicSavedEmpty");
    const savedListEl = document.getElementById("aicSavedList");
    const savedPaginationWrapEl = document.getElementById("aicSavedPaginationWrap");
    const savedLoadMoreBtnEl = document.getElementById("aicSavedLoadMoreBtn");

    const savedNoteModalEl = document.getElementById("aicSavedNoteModal");
    const savedNoteConvTitleEl = document.getElementById("aicSavedNoteConvTitle");
    const savedNoteInputEl = document.getElementById("aicSavedNoteInput");
    const savedNoteCharCountEl = document.getElementById("aicSavedNoteCharCount");
    const savedNoteErrorEl = document.getElementById("aicSavedNoteError");
    const savedNoteClearBtnEl = document.getElementById("aicSavedNoteClearBtn");
    const savedNoteSaveBtnEl = document.getElementById("aicSavedNoteSaveBtn");

    let activeSavedOffset = 0;
    const activeSavedLimit = 20;
    let activeSavedHasMore = false;
    let activeSavedLoading = false;
    let activeSavedSearchTimer = null;
    let pendingNoteMsgId = null;

    let pendingInstructionsConvId = null;
    let originalInstructionsText = "";
    const AI_PRESETS = {
        study_tutor: "You are an encouraging, patient study tutor. Break down complex concepts into simple steps, use analogies, and ask guiding questions to check my understanding before moving to the next concept.",
        coding_assistant: "You are an expert senior software engineer. Provide clean, well-tested, production-ready code with concise explanations. Point out edge cases, best practices, and performance trade-offs.",
        interview_prep: "You are an experienced technical and behavioral interviewer. Conduct a realistic mock interview by asking one focused question at a time, evaluating my answer, giving constructive feedback, and then moving to the next question.",
        concise_answers: "Provide direct, high-signal, concise answers. Avoid pleasantries, fluff, or excessive preamble. Use bullet points and code blocks where appropriate.",
        creative_writing: "You are an imaginative creative writing partner and editor. Use evocative imagery, strong character voices, and engaging narrative prose. Offer compelling plot ideas and stylistic improvements.",
    };

    const homeLinkEl = document.querySelector("[data-home-link]");
    const composerWrap = document.querySelector(".aic-composer-wrap");
    const composerForm = document.querySelector("[data-composer-form]");
    const composerInput = document.querySelector("[data-composer-input]");
    const sendBtn = composerForm?.querySelector(".aic-send-btn");
    const imageModeBtn = document.getElementById("aicImageModeBtn");
    const imageModePanelEl = document.getElementById("aicImageModePanel");
    const imageModeCancelBtn = document.getElementById("aicImageModeCancelBtn");
    const voiceRecordBtn = document.getElementById("aicVoiceRecordBtn");
    const voicePanelEl = document.getElementById("aicVoicePanel");
    const voiceStatusDotEl = document.getElementById("aicVoiceStatusDot");
    const voiceStatusTextEl = document.getElementById("aicVoiceStatusText");
    const voiceTimerEl = document.getElementById("aicVoiceTimer");
    const voiceStopBtn = document.getElementById("aicVoiceStopBtn");
    const voiceSendBtn = document.getElementById("aicVoiceSendBtn");
    const voiceCancelBtn = document.getElementById("aicVoiceCancelBtn");
    const voicePreviewWrapEl = document.getElementById("aicVoicePreviewWrap");
    const voicePreviewAudioEl = document.getElementById("aicVoicePreviewAudio");
    const voiceErrorBannerEl = document.getElementById("aicVoiceErrorBanner");
    const voiceErrorTextEl = document.getElementById("aicVoiceErrorText");
    const selectedModelLabel = document.querySelector("[data-selected-model]");
    const toastElement = document.getElementById("aicStatusToast");
    const toastText = document.getElementById("aicStatusToastText");

    // Share modal elements
    const shareAuthPromptEl = document.getElementById("aicShareAuthPrompt");
    const shareControlsEl = document.getElementById("aicShareControls");
    const generateShareBtn = document.getElementById("aicGenerateShareBtn");
    const generateShareLabel = document.getElementById("aicGenerateShareLabel");
    const revokeShareBtn = document.getElementById("aicRevokeShareBtn");
    const shareLinkBox = document.getElementById("aicShareLinkBox");
    const shareLinkInput = document.getElementById("aicShareLinkInput");
    const copyShareLinkBtn = document.getElementById("aicCopyShareLinkBtn");
    const participantsModalListEl = document.getElementById("aicParticipantsModalList");

    // Settings modal elements
    const settingsModalEl = document.getElementById("aicSettingsModal");
    const settingsFormEl = document.getElementById("aicSettingsForm");
    const preferredLanguageSelectEl = document.getElementById("aicPreferredLanguageSelect");
    const autoTranslateToggleEl = document.getElementById("aicAutoTranslateToggle");
    const autoReadToggleEl = document.getElementById("aicAutoReadToggle");
    const aiVoiceSelectEl = document.getElementById("aicAiVoiceSelect");
    const previewVoiceBtn = document.getElementById("aicPreviewVoiceBtn");
    const voiceSupportNoteEl = document.getElementById("aicVoiceSupportNote");
    const voiceSupportNoteTextEl = document.getElementById("aicVoiceSupportNoteText");
    const useAutoVoiceBtn = document.getElementById("aicUseAutoVoiceBtn");
    const addCustomVoiceBtn = document.getElementById("aicAddCustomVoiceBtn");
    const customVoiceConfigNoticeEl = document.getElementById("aicCustomVoiceConfigNotice");
    const customVoiceConfigNoticeTextEl = document.getElementById("aicCustomVoiceConfigNoticeText");
    const customVoiceCreatorEl = document.getElementById("aicCustomVoiceCreator");
    const customVoiceNameInputEl = document.getElementById("aicCustomVoiceNameInput");
    const customRecordSampleBtn = document.getElementById("aicCustomRecordSampleBtn");
    const customStopSampleBtn = document.getElementById("aicCustomStopSampleBtn");
    const customAudioFileInputEl = document.getElementById("aicCustomAudioFileInput");
    const customSampleTimerEl = document.getElementById("aicCustomSampleTimer");
    const customSampleStatusEl = document.getElementById("aicCustomSampleStatus");
    const customSamplePreviewWrapEl = document.getElementById("aicCustomSamplePreviewWrap");
    const customSamplePreviewAudioEl = document.getElementById("aicCustomSamplePreviewAudio");
    const customClearSampleBtn = document.getElementById("aicCustomClearSampleBtn");
    const customConsentCheckboxEl = document.getElementById("aicCustomConsentCheckbox");
    const customVoiceErrorEl = document.getElementById("aicCustomVoiceError");
    const customVoiceErrorTextEl = document.getElementById("aicCustomVoiceErrorText");
    const cancelCustomVoiceBtn = document.getElementById("aicCancelCustomVoiceBtn");
    const createCustomVoiceBtn = document.getElementById("aicCreateCustomVoiceBtn");
    const customVoicesListEl = document.getElementById("aicCustomVoicesList");
    const emptyCustomVoicesEl = document.getElementById("aicEmptyCustomVoices");
    const pocketStatusBadgeEl = document.getElementById("aicPocketStatusBadge");
    const pocketRefreshBtn = document.getElementById("aicPocketRefreshBtn");
    const pocketVoiceSelectEl = document.getElementById("aicPocketVoiceSelect");
    const pocketTextInputEl = document.getElementById("aicPocketTextInput");
    const pocketSpeakBtn = document.getElementById("aicPocketSpeakBtn");
    const pocketVoiceIdInputEl = document.getElementById("aicPocketVoiceIdInput");
    const pocketRecordBtn = document.getElementById("aicPocketRecordBtn");
    const pocketStopBtn = document.getElementById("aicPocketStopBtn");
    const pocketRecordTimerEl = document.getElementById("aicPocketRecordTimer");
    const pocketWavFileInputEl = document.getElementById("aicPocketWavFileInput");
    const pocketSampleStatusEl = document.getElementById("aicPocketSampleStatus");
    const pocketSamplePreviewWrapEl = document.getElementById("aicPocketSamplePreviewWrap");
    const pocketSamplePreviewAudioEl = document.getElementById("aicPocketSamplePreviewAudio");
    const pocketClearSampleBtn = document.getElementById("aicPocketClearSampleBtn");
    const pocketUploadBtn = document.getElementById("aicPocketUploadBtn");
    const pocketStatusNoteEl = document.getElementById("aicPocketStatusNote");
    const pocketStatusNoteTextEl = document.getElementById("aicPocketStatusNoteText");
    const saveSettingsBtn = document.getElementById("aicSaveSettingsBtn");
    const sidebarLanguageBadgeEl = document.getElementById("aicSidebarLanguageBadge");

    const statusToast = toastElement && window.bootstrap
        ? new window.bootstrap.Toast(toastElement, { delay: 3400 })
        : null;

    let activeConversation = null;
    let activeShareToken = null;
    let currentUserProfile = null;
    let activePreferredLanguage = "English";
    let activeAutoTranslate = true;
    let activeAutoReadAi = false;
    let activeAiVoiceKey = "auto";
    try {
        activeAutoReadAi = localStorage.getItem("aic-auto-read-ai") === "true";
        activeAiVoiceKey = localStorage.getItem("aic-ai-voice") || "auto";
    } catch (err) {
        activeAutoReadAi = false;
        activeAiVoiceKey = "auto";
    }
    let isSending = false;
    let activeImageMode = false;
    let joinedRoomId = null;

    // Sidebar Organization & Global Chat Search State
    let sidebarConversations = [];
    let sidebarFolders = [];
    let sidebarFavoritesOnly = false;
    let sidebarFolderFilter = ""; // "" | "__unfiled__" | folder.id
    let sidebarStatusFilter = "active"; // "active" | "archived" | "trash"
    let sidebarSearchQuery = "";
    let sidebarSearchOffset = 0;
    let sidebarSearchTotal = 0;
    let sidebarSearchHasMore = false;
    let sidebarSearchDebounceTimer = null;
    let sidebarSearchReqGen = 0;
    let activeContextConvId = null;
    let pendingRenameConvId = null;
    let pendingFolderModalMode = "create"; // "create" | "rename"
    let pendingFolderTargetId = null;
    let pendingDeleteFolderId = null;
    let pendingMoveConvId = null;
    let pendingExportConvId = null;
    let pendingPermanentDeleteConvId = null;
    let highlightTimerId = null;

    const sidebarStateEl = document.getElementById("aicSidebarState");
    if (sidebarStateEl) {
        try {
            const parsedSidebar = JSON.parse(sidebarStateEl.textContent || "{}");
            if (Array.isArray(parsedSidebar.conversations)) {
                sidebarConversations = parsedSidebar.conversations;
            }
            if (Array.isArray(parsedSidebar.folders)) {
                sidebarFolders = parsedSidebar.folders;
            }
        } catch (err) {
            sidebarConversations = [];
            sidebarFolders = [];
        }
    }
    let translationQueue = [];
    let isTranslatingQueue = false;
    let translationBatchGen = 0;

    // Text-to-Speech (Read AI Replies Aloud) state
    let activeTtsRow = null;
    let activeTtsMessageId = null;
    let activeTtsState = "idle"; // "idle" | "speaking" | "paused"
    let activeTtsSessionGen = 0;
    let activeTtsAudio = null;
    let activeTtsAudioUrl = null;
    let activeTtsFetchAbort = null;
    const autoSpokenMessageIds = new Set();

    // Custom Voice Cloning state
    let customVoicesList = [];
    let isCustomCloningConfigured = false;
    let customVoicesLoaded = false;
    let customSampleRecorder = null;
    let customSampleStream = null;
    let customSampleChunks = [];
    let customSampleBlob = null;
    let customSampleFilename = "";
    let customSamplePreviewUrl = null;
    let customSampleTimerInterval = null;
    let customSampleStartedMs = 0;
    let isRecordingCustomSample = false;
    let isCreatingCustomVoice = false;
    let previewAudioEl = null;
    let previewAudioUrl = null;

    // Local Kyutai Pocket TTS state
    let pocketVoicesList = [];
    let isPocketTtsOnline = false;
    let pocketTtsLoaded = false;
    let pocketSampleRecorder = null;
    let pocketSampleStream = null;
    let pocketSampleChunks = [];
    let pocketSampleBlob = null;
    let pocketSampleFilename = "";
    let pocketSamplePreviewUrl = null;
    let pocketSampleTimerInterval = null;
    let pocketSampleStartedMs = 0;
    let isRecordingPocketSample = false;

    // Voice recording state
    let voiceRecorder = null;
    let voiceStream = null;
    let voiceChunks = [];
    let voiceBlob = null;
    let voicePreviewUrl = null;
    let voiceDurationSeconds = 0;
    let voiceTimerInterval = null;
    let voiceStartedAtMs = 0;
    let isRecordingVoice = false;
    let isUploadingVoice = false;
    let voiceCanceled = false;

    const socket = typeof window.io === "function" ? window.io() : null;

    function showNotice(message) {
        if (!statusToast || !toastText) return;
        toastText.textContent = message;
        statusToast.show();
    }

    // ----------------------------------------------------------------------
    // Theme Toggle (Dark Default / Light Option)
    // ----------------------------------------------------------------------
    function applyTheme(theme) {
        document.documentElement.setAttribute("data-theme", theme);
        document.documentElement.setAttribute("data-bs-theme", theme);

        document.querySelectorAll("[data-theme-icon]").forEach((icon) => {
            icon.className = theme === "dark" ? "bi bi-sun" : "bi bi-moon-stars";
        });

        try {
            localStorage.setItem("aic-theme", theme);
        } catch (err) {
            // Ignore storage errors in restricted browsing modes.
        }
    }

    const currentTheme = document.documentElement.getAttribute("data-theme") || "dark";
    applyTheme(currentTheme);

    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
        button.addEventListener("click", () => {
            const active = document.documentElement.getAttribute("data-theme") || "dark";
            applyTheme(active === "dark" ? "light" : "dark");
        });
    });

    // ----------------------------------------------------------------------
    // Collapsible Sidebar (Desktop Collapse + Mobile Drawer)
    // ----------------------------------------------------------------------
    const isMobileViewport = () => window.matchMedia("(max-width: 767.98px)").matches;

    function closeMobileSidebar() {
        if (!appShell || !backdrop) return;
        appShell.classList.remove("is-sidebar-open");
        backdrop.classList.remove("is-visible");
    }

    function toggleSidebar() {
        if (!appShell) return;

        if (isMobileViewport()) {
            const opened = appShell.classList.toggle("is-sidebar-open");
            if (backdrop) backdrop.classList.toggle("is-visible", opened);
        } else {
            const collapsed = appShell.classList.toggle("is-sidebar-collapsed");
            if (collapseIcon) {
                collapseIcon.className = collapsed ? "bi bi-chevron-right" : "bi bi-chevron-left";
            }
        }
    }

    document.querySelectorAll("[data-sidebar-toggle]").forEach((button) => {
        button.addEventListener("click", toggleSidebar);
    });

    if (backdrop) {
        backdrop.addEventListener("click", closeMobileSidebar);
    }

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeMobileSidebar();
        }
    });

    window.addEventListener("resize", () => {
        if (!isMobileViewport()) {
            closeMobileSidebar();
        }
    });

    // ----------------------------------------------------------------------
    // Composer Sizing & AI Model Selector
    // ----------------------------------------------------------------------
    function autoResizeTextarea(textarea) {
        textarea.style.height = "auto";
        textarea.style.height = `${Math.min(textarea.scrollHeight, 130)}px`;
        textarea.style.overflowY = textarea.scrollHeight > 130 ? "auto" : "hidden";
    }

    if (composerInput) {
        composerInput.addEventListener("input", () => autoResizeTextarea(composerInput));
        composerInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                composerForm?.requestSubmit();
            }
        });
    }

    const modelOptions = document.querySelectorAll("[data-model-option]");
    modelOptions.forEach((option) => {
        option.addEventListener("click", () => {
            modelOptions.forEach((el) => el.classList.remove("active"));
            option.classList.add("active");
            const chosenModel = option.getAttribute("data-model-option") || "AI Model";
            if (selectedModelLabel) {
                selectedModelLabel.textContent = chosenModel;
            }
            if (conversationModelEl && activeConversation) {
                conversationModelEl.textContent = chosenModel;
            }
        });
    });

    function getSelectedModel() {
        return selectedModelLabel?.textContent?.trim() || "AI Model";
    }

    // ----------------------------------------------------------------------
    // XSS-Safe Markdown Renderer (DOM-constructed, zero raw HTML injection)
    // ----------------------------------------------------------------------
    function appendInlineMarkdown(parent, text) {
        if (!text) return;

        // Tokenize inline code first so markdown characters inside `...` stay literal.
        const inlinePattern = /(`[^`\n]+`|\*\*\*(?:`[^`\n]+`|[^*\n])+?\*\*\*|\*\*(?:`[^`\n]+`|[^*\n])+?\*\*|__(?:`[^`\n]+`|[^_\n])+?__|(?<!\w)\*(?:`[^`\n]+`|[^*\n])+?\*(?!\w)|(?<!\w)_(?:`[^`\n]+`|[^_\n])+?_(?!\w)|\[[^\]\n]+\]\((https?:\/\/[^\s)]+)\))/g;
        let lastIndex = 0;
        let match;

        while ((match = inlinePattern.exec(text)) !== null) {
            if (match.index > lastIndex) {
                parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
            }

            const token = match[0];
            if (token.startsWith("`") && token.endsWith("`")) {
                const code = document.createElement("code");
                code.className = "aic-inline-code";
                code.textContent = token.slice(1, -1);
                parent.appendChild(code);
            } else if (token.startsWith("***") && token.endsWith("***")) {
                const strong = document.createElement("strong");
                const em = document.createElement("em");
                appendInlineMarkdown(em, token.slice(3, -3));
                strong.appendChild(em);
                parent.appendChild(strong);
            } else if (
                (token.startsWith("**") && token.endsWith("**")) ||
                (token.startsWith("__") && token.endsWith("__"))
            ) {
                const strong = document.createElement("strong");
                appendInlineMarkdown(strong, token.slice(2, -2));
                parent.appendChild(strong);
            } else if (
                (token.startsWith("*") && token.endsWith("*")) ||
                (token.startsWith("_") && token.endsWith("_"))
            ) {
                const em = document.createElement("em");
                appendInlineMarkdown(em, token.slice(1, -1));
                parent.appendChild(em);
            } else if (token.startsWith("[") && match[2]) {
                const labelEnd = token.indexOf("](");
                const link = document.createElement("a");
                link.href = match[2];
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = token.slice(1, labelEnd);
                parent.appendChild(link);
            } else {
                parent.appendChild(document.createTextNode(token));
            }

            lastIndex = inlinePattern.lastIndex;
        }

        if (lastIndex < text.length) {
            parent.appendChild(document.createTextNode(text.slice(lastIndex)));
        }
    }

    function createCodeBlockElement(language, codeText) {
        const wrapper = document.createElement("div");
        wrapper.className = "aic-code-block";

        const header = document.createElement("div");
        header.className = "aic-code-header";

        const langLabel = document.createElement("span");
        langLabel.className = "aic-code-lang";
        langLabel.textContent = language || "code";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "aic-copy-code-btn";
        copyBtn.innerHTML = '<i class="bi bi-clipboard"></i><span>Copy</span>';
        copyBtn.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(codeText);
                copyBtn.innerHTML = '<i class="bi bi-check2"></i><span>Copied</span>';
                setTimeout(() => {
                    copyBtn.innerHTML = '<i class="bi bi-clipboard"></i><span>Copy</span>';
                }, 1800);
            } catch (err) {
                showNotice("Could not copy code to clipboard.");
            }
        });

        header.appendChild(langLabel);
        header.appendChild(copyBtn);

        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = codeText;
        pre.appendChild(code);

        wrapper.appendChild(header);
        wrapper.appendChild(pre);
        return wrapper;
    }

    function renderSafeMarkdown(markdownText) {
        const fragment = document.createDocumentFragment();
        const normalized = String(markdownText || "").replace(/\r\n?/g, "\n");
        const lines = normalized.split("\n");

        let i = 0;
        let paragraphLines = [];

        function flushParagraph() {
            if (paragraphLines.length === 0) return;
            const p = document.createElement("p");
            paragraphLines.forEach((lineText, idx) => {
                if (idx > 0) p.appendChild(document.createElement("br"));
                appendInlineMarkdown(p, lineText);
            });
            fragment.appendChild(p);
            paragraphLines = [];
        }

        while (i < lines.length) {
            const line = lines[i];
            const trimmed = line.trim();

            const fenceMatch = line.match(/^\s*```([a-zA-Z0-9_+-]*)\s*$/);
            if (fenceMatch) {
                flushParagraph();
                const lang = fenceMatch[1] || "";
                const codeLines = [];
                i += 1;
                while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
                    codeLines.push(lines[i]);
                    i += 1;
                }
                fragment.appendChild(createCodeBlockElement(lang, codeLines.join("\n")));
                i += 1;
                continue;
            }

            if (!trimmed) {
                flushParagraph();
                i += 1;
                continue;
            }

            if (/^(\*\s*\*\s*\*|-{3,}|_{3,})\s*$/.test(trimmed)) {
                flushParagraph();
                fragment.appendChild(document.createElement("hr"));
                i += 1;
                continue;
            }

            const headingMatch = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*$/);
            if (headingMatch) {
                flushParagraph();
                const level = headingMatch[1].length;
                const heading = document.createElement(`h${level}`);
                appendInlineMarkdown(heading, headingMatch[2]);
                fragment.appendChild(heading);
                i += 1;
                continue;
            }

            if (/^\s*>\s?/.test(line)) {
                flushParagraph();
                const quote = document.createElement("blockquote");
                const quoteLines = [];
                while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                    quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
                    i += 1;
                }
                quote.appendChild(renderSafeMarkdown(quoteLines.join("\n")));
                fragment.appendChild(quote);
                continue;
            }

            if (/^\s*[-*+]\s+/.test(line)) {
                flushParagraph();
                const ul = document.createElement("ul");
                while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
                    const li = document.createElement("li");
                    const itemText = lines[i].replace(/^\s*[-*+]\s+/, "");
                    appendInlineMarkdown(li, itemText);
                    ul.appendChild(li);
                    i += 1;
                }
                fragment.appendChild(ul);
                continue;
            }

            if (/^\s*\d+[.)]\s+/.test(line)) {
                flushParagraph();
                const ol = document.createElement("ol");
                while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
                    const li = document.createElement("li");
                    const itemText = lines[i].replace(/^\s*\d+[.)]\s+/, "");
                    appendInlineMarkdown(li, itemText);
                    ol.appendChild(li);
                    i += 1;
                }
                fragment.appendChild(ol);
                continue;
            }

            paragraphLines.push(line);
            i += 1;
        }

        flushParagraph();
        return fragment;
    }

    // ----------------------------------------------------------------------
    // Chat UI Rendering Helpers (Participants, Messages, Inline Edit)
    // ----------------------------------------------------------------------
    // ----------------------------------------------------------------------
    // Text-to-Speech (Browser speechSynthesis for AI Replies)
    // ----------------------------------------------------------------------
    const LANGUAGE_TTS_CODES = {
        English: ["en-us", "en-gb", "en-in", "en"],
        Tamil: ["ta-in", "ta-lk", "ta-sg", "ta"],
        Hindi: ["hi-in", "hi"],
        Chinese: ["zh-cn", "zh-tw", "zh-hk", "zh"],
        Korean: ["ko-kr", "ko"],
        Japanese: ["ja-jp", "ja"],
        Spanish: ["es-es", "es-mx", "es-us", "es"],
        French: ["fr-fr", "fr-ca", "fr"],
        German: ["de-de", "de"],
        Arabic: ["ar-sa", "ar-eg", "ar"],
        Portuguese: ["pt-br", "pt-pt", "pt"],
        Italian: ["it-it", "it"],
        Russian: ["ru-ru", "ru"],
        Indonesian: ["id-id", "id"],
        Malay: ["ms-my", "ms"],
        Telugu: ["te-in", "te"],
        Malayalam: ["ml-in", "ml"],
        Bengali: ["bn-in", "bn-bd", "bn"],
    };

    const LATIN_SCRIPT_LANGUAGES = new Set([
        "English",
        "Spanish",
        "French",
        "German",
        "Portuguese",
        "Italian",
        "Indonesian",
        "Malay",
    ]);

    function isSpeechSynthesisSupported() {
        return Boolean(
            window.speechSynthesis &&
            typeof window.SpeechSynthesisUtterance === "function"
        );
    }

    function extractSpeakableText(markdownText) {
        let text = String(markdownText || "");
        if (!text.trim()) return "";
        text = text.replace(/```[\s\S]*?```/g, " Code snippet. ");
        text = text.replace(/`([^`\n]+)`/g, "$1");
        text = text.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1");
        text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
        text = text.replace(/^\s{0,3}>\s?/gm, "");
        text = text.replace(/^\s*[-*+]\s+/gm, "");
        text = text.replace(/^\s*\d+[.)]\s+/gm, "");
        text = text.replace(/(\*\*\*|\*\*|__|[*_~])/g, "");
        text = text.replace(/\r\n?|\n+/g, " ");
        text = text.replace(/\s+/g, " ").trim();
        return text;
    }

    function getDisplayedMessageText(row, message) {
        if (!message) return "";
        const useTranslation = Boolean(
            activeAutoTranslate &&
            message.translation?.translated_content &&
            !row?._showingOriginal
        );
        return useTranslation ? message.translation.translated_content : message.content;
    }

    function getCopyableMessageText(row, message) {
        if (!message) return "";
        if (message.voice_attachment) {
            return String(message.voice_attachment.transcript || "").trim();
        }
        if (message.image_attachment) {
            return String(message.image_attachment.prompt || message.content || "").trim();
        }
        return String(getDisplayedMessageText(row, message) || "");
    }

    async function writeTextToClipboard(text) {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            try {
                await navigator.clipboard.writeText(text);
                return true;
            } catch (err) {
                // Fall back to execCommand copy below
            }
        }

        if (typeof document.createElement !== "function" || !document.body) {
            return false;
        }

        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);

        try {
            if (typeof textarea.select === "function") {
                textarea.select();
            }
            if (typeof textarea.setSelectionRange === "function") {
                textarea.setSelectionRange(0, text.length);
            }
            return typeof document.execCommand === "function"
                ? Boolean(document.execCommand("copy"))
                : false;
        } catch (err) {
            return false;
        } finally {
            textarea.remove();
        }
    }

    function showCopiedConfirmation(copyBtn) {
        if (!copyBtn) return;
        if (copyBtn._copyResetTimer) {
            window.clearTimeout(copyBtn._copyResetTimer);
        }
        const actionsWrap = copyBtn.closest?.(".aic-msg-actions") || copyBtn.parentNode;
        copyBtn.classList.add("is-copied");
        actionsWrap?.classList?.add("has-copied");
        copyBtn.setAttribute("aria-label", "Copied!");
        copyBtn.innerHTML = '<i class="bi bi-check2" aria-hidden="true"></i><span>Copied!</span>';

        copyBtn._copyResetTimer = window.setTimeout(() => {
            copyBtn.classList.remove("is-copied");
            actionsWrap?.classList?.remove("has-copied");
            copyBtn.setAttribute("aria-label", "Copy message");
            copyBtn.innerHTML = '<i class="bi bi-copy" aria-hidden="true"></i><span>Copy</span>';
            copyBtn._copyResetTimer = null;
        }, 1800);
    }

    function createCopyActionButton(row) {
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "aic-msg-action-btn aic-copy-btn";
        copyBtn.setAttribute("data-copy-action", "copy");
        copyBtn.setAttribute("aria-label", "Copy message");
        copyBtn.title = "Copy message";
        copyBtn.innerHTML = '<i class="bi bi-copy" aria-hidden="true"></i><span>Copy</span>';

        copyBtn.addEventListener("click", async () => {
            const msg = row?._messageData;
            const textToCopy = getCopyableMessageText(row, msg);
            if (!textToCopy.trim()) {
                showNotice(
                    msg?.voice_attachment
                        ? "No transcript is available to copy for this voice message."
                        : "There is no text to copy in this message."
                );
                return;
            }
            const copied = await writeTextToClipboard(textToCopy);
            if (copied) {
                showCopiedConfirmation(copyBtn);
            } else {
                showNotice("Unable to copy message to clipboard.");
            }
        });

        return copyBtn;
    }

    function createBookmarkActionButton(row) {
        const msg = row?._messageData;
        const msgId = msg?.id;
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "aic-msg-action-btn aic-msg-save-btn" + (msg?.is_saved ? " is-saved" : "");
        saveBtn.setAttribute("data-msg-save-btn", msgId || "");
        saveBtn.setAttribute("aria-label", msg?.is_saved ? "Remove from saved" : "Save message");
        saveBtn.title = msg?.is_saved ? "Remove from saved" : "Save message";
        saveBtn.innerHTML = msg?.is_saved
            ? '<i class="bi bi-bookmark-fill" aria-hidden="true"></i><span>Saved</span>'
            : '<i class="bi bi-bookmark" aria-hidden="true"></i><span>Save</span>';

        saveBtn.addEventListener("click", async () => {
            if (!row?._messageData?.id) return;
            await toggleSaveMessageRow(row);
        });

        return saveBtn;
    }

    function createNoteActionButton(row) {
        const msg = row?._messageData;
        const msgId = msg?.id;
        const noteBtn = document.createElement("button");
        noteBtn.type = "button";
        noteBtn.className = "aic-msg-action-btn aic-msg-note-btn" + (msg?.saved_note ? " has-note" : "") + (msg?.is_saved ? "" : " d-none");
        noteBtn.setAttribute("data-msg-note-btn", msgId || "");
        noteBtn.setAttribute("aria-label", msg?.saved_note ? "Edit personal note" : "Add personal note");
        noteBtn.title = msg?.saved_note ? `Note: ${msg.saved_note}` : "Add personal note";
        noteBtn.innerHTML = msg?.saved_note
            ? '<i class="bi bi-sticky-fill" aria-hidden="true"></i><span>Note</span>'
            : '<i class="bi bi-sticky" aria-hidden="true"></i><span>Add Note</span>';

        noteBtn.addEventListener("click", () => {
            if (!row?._messageData?.id) return;
            openSavedNoteModal(row._messageData.id, row._messageData.saved_note || "", activeConversation?.title || "Conversation");
        });

        return noteBtn;
    }

    async function toggleSaveMessageRow(row) {
        const msg = row?._messageData;
        if (!msg?.id) return;
        const willSave = !Boolean(msg.is_saved);

        // Optimistically update UI
        msg.is_saved = willSave;
        const saveBtn = row.querySelector(".aic-msg-save-btn");
        const noteBtn = row.querySelector(".aic-msg-note-btn");
        if (saveBtn) {
            saveBtn.classList.toggle("is-saved", willSave);
            saveBtn.innerHTML = willSave
                ? '<i class="bi bi-bookmark-fill" aria-hidden="true"></i><span>Saved</span>'
                : '<i class="bi bi-bookmark" aria-hidden="true"></i><span>Save</span>';
            saveBtn.title = willSave ? "Remove from saved" : "Save message";
        }
        if (noteBtn) {
            noteBtn.classList.toggle("d-none", !willSave);
        }

        try {
            const resp = await fetch(`/chat/api/messages/${msg.id}/save`, {
                method: willSave ? "POST" : "DELETE",
                headers: { "Content-Type": "application/json" },
                body: willSave ? JSON.stringify({ note: msg.saved_note || null }) : null,
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                // Revert
                msg.is_saved = !willSave;
                if (saveBtn) {
                    saveBtn.classList.toggle("is-saved", !willSave);
                    saveBtn.innerHTML = !willSave
                        ? '<i class="bi bi-bookmark-fill" aria-hidden="true"></i><span>Saved</span>'
                        : '<i class="bi bi-bookmark" aria-hidden="true"></i><span>Save</span>';
                }
                if (noteBtn) noteBtn.classList.toggle("d-none", willSave);
                showNotice(data.error || "Unable to update saved message.");
                return;
            }
            if (willSave) {
                showNotice("Message saved! You can add a personal note anytime.");
            } else {
                msg.saved_note = "";
                if (noteBtn) {
                    noteBtn.classList.remove("has-note");
                    noteBtn.innerHTML = '<i class="bi bi-sticky" aria-hidden="true"></i><span>Add Note</span>';
                }
                showNotice("Message removed from saved.");
            }
        } catch (err) {
            showNotice("Network error while updating saved message.");
        }
    }

    const VOICE_PREVIEW_SAMPLES = {
        English: "Hello! This is a preview of the selected AI Circle voice.",
        Tamil: "வணக்கம்! இது AI Circle தமிழ் குரல் முன்னோட்டம்.",
        Hindi: "नमस्ते! यह AI Circle की चुनी हुई हिंदी आवाज़ है।",
        Chinese: "你好！这是所选 AI Circle 语音的预览。",
        Korean: "안녕하세요! 선택하신 AI Circle 음성 미리듣기입니다.",
        Japanese: "こんにちは！これは選択した AI Circle 音声のプレビューです。",
        Spanish: "¡Hola! Esta es una vista previa de la voz seleccionada en AI Circle.",
        French: "Bonjour ! Ceci est un aperçu de la voix sélectionnée dans AI Circle.",
        German: "Hallo! Dies ist eine Vorschau der ausgewählten AI Circle Stimme.",
        Arabic: "مرحبًا! هذه معاينة للصوت المختار في AI Circle.",
        Portuguese: "Olá! Esta é uma prévia da voz selecionada no AI Circle.",
        Italian: "Ciao! Questa è un'anteprima della voce selezionata su AI Circle.",
        Russian: "Привет! Это предпросмотр выбранного голоса AI Circle.",
        Indonesian: "Halo! Ini adalah pratinjau suara AI Circle yang dipilih.",
        Malay: "Hai! Ini ialah pratonton suara AI Circle yang dipilih.",
        Telugu: "నమస్కారం! ఇది ఎంచుకున్న AI Circle తెలుగు వాయిస్ ప్రివ్యూ.",
        Malayalam: "നമസ്കാരം! ഇത് തിരഞ്ഞെടുത്ത AI Circle മലയാളം ശബ്ദ പ്രിവ്യൂ ആണ്.",
        Bengali: "নমস্কার! এটি নির্বাচিত AI Circle বাংলা ভয়েসের প্রিভিউ।",
    };

    const CODE_TO_LANGUAGE_NAME = Object.fromEntries(
        Object.entries(LANGUAGE_TTS_CODES).map(([name, tags]) => [tags[0].split("-")[0], name])
    );

    function getVoiceKey(voice) {
        if (!voice) return "auto";
        return String(voice.voiceURI || `${voice.name || ""}::${voice.lang || ""}`);
    }

    function findVoiceByKey(key, voices) {
        if (!key || key === "auto" || !Array.isArray(voices)) return null;
        return (
            voices.find((v) => getVoiceKey(v) === key) ||
            voices.find((v) => `${v.name || ""}::${v.lang || ""}` === key) ||
            voices.find((v) => v.name === key) ||
            null
        );
    }

    function formatVoiceLanguageLabel(langTag) {
        const cleanTag = String(langTag || "").trim().replace(/_/g, "-");
        if (!cleanTag) return "System Language";
        const base = cleanTag.split("-")[0].toLowerCase();
        if (CODE_TO_LANGUAGE_NAME[base]) {
            return CODE_TO_LANGUAGE_NAME[base];
        }
        try {
            if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
                const dn = new Intl.DisplayNames(["en"], { type: "language" });
                const resolved = dn.of(base);
                if (resolved) return resolved;
            }
        } catch (err) {
            // Fall through to raw tag
        }
        return cleanTag;
    }

    function formatVoiceOptionLabel(voice) {
        const rawName = String(voice?.name || "System Voice").trim();
        const shortName = rawName.replace(/\s+[-–—]\s+[^(-]+(?:\s*\([^)]+\))?\s*$/, "").trim();
        return shortName || rawName;
    }

    function doesVoiceSupportLanguage(voice, targetLang) {
        if (!voice) return false;
        const candidates = LANGUAGE_TTS_CODES[targetLang] || ["en-us", "en"];
        const targetBase = candidates[0].split("-")[0];
        const voiceLang = String(voice.lang || "").toLowerCase().replace(/_/g, "-");
        const voiceBase = voiceLang.split("-")[0];
        if (voiceBase) {
            return voiceBase === targetBase;
        }
        return String(voice.name || "").toLowerCase().includes(String(targetLang || "").toLowerCase());
    }

    function setSettingsVoiceNote(message = "", showAutoSwitch = false) {
        if (!voiceSupportNoteEl || !voiceSupportNoteTextEl) return;
        if (!message) {
            voiceSupportNoteEl.classList.add("d-none");
            voiceSupportNoteTextEl.textContent = "";
            if (useAutoVoiceBtn) useAutoVoiceBtn.classList.add("d-none");
            return;
        }
        voiceSupportNoteTextEl.textContent = message;
        voiceSupportNoteEl.classList.remove("d-none");
        if (useAutoVoiceBtn) {
            useAutoVoiceBtn.classList.toggle("d-none", !showAutoSwitch);
        }
    }

    function populateAiVoiceOptions() {
        if (!aiVoiceSelectEl) return;
        const previousSelection = aiVoiceSelectEl.value || activeAiVoiceKey || "auto";

        aiVoiceSelectEl.innerHTML = "";
        const autoOpt = document.createElement("option");
        autoOpt.value = "auto";
        autoOpt.textContent = "Default / Auto-select (Match reply language)";
        aiVoiceSelectEl.appendChild(autoOpt);

        // Group My Custom Voices (displaying only the voice name)
        if (customVoicesList.length > 0) {
            const customGroup = document.createElement("optgroup");
            customGroup.label = "My Custom Voices";
            customVoicesList.forEach((cv) => {
                const opt = document.createElement("option");
                opt.value = `custom:${cv.public_id}`;
                opt.textContent = String(cv.name || "Custom Voice").trim();
                opt.title = `${opt.textContent} (Custom)`;
                customGroup.appendChild(opt);
            });
            aiVoiceSelectEl.appendChild(customGroup);
        }

        const speechSupported = isSpeechSynthesisSupported();
        const voices = speechSupported ? (window.speechSynthesis.getVoices?.() || []) : [];

        if (voices.length > 0) {
            const sysGroup = document.createElement("optgroup");
            sysGroup.label = "System Voices";
            voices.forEach((voice) => {
                const opt = document.createElement("option");
                opt.value = getVoiceKey(voice);
                opt.textContent = formatVoiceOptionLabel(voice);
                opt.title = `${voice.name} (${voice.lang || "unknown"})`;
                sysGroup.appendChild(opt);
            });
            aiVoiceSelectEl.appendChild(sysGroup);
        }

        // Group Local Pocket TTS Voices (offline localhost:8005)
        if (pocketVoicesList.length > 0) {
            const pocketGroup = document.createElement("optgroup");
            pocketGroup.label = "Local Pocket TTS Voices";
            pocketVoicesList.forEach((pv) => {
                const opt = document.createElement("option");
                opt.value = `pocket:${pv.voice_id}`;
                opt.textContent = pv.type === "custom" ? `${pv.name} (Local Custom)` : `${pv.name} (Local)`;
                opt.title = `${pv.name} (Pocket TTS)`;
                pocketGroup.appendChild(opt);
            });
            aiVoiceSelectEl.appendChild(pocketGroup);
        }

        const hasAnySelectableVoice =
            customVoicesList.length > 0 || pocketVoicesList.length > 0 || speechSupported;
        aiVoiceSelectEl.disabled = !hasAnySelectableVoice;
        if (previewVoiceBtn) previewVoiceBtn.disabled = !hasAnySelectableVoice;

        const desiredKey = activeAiVoiceKey && activeAiVoiceKey !== "auto"
            ? activeAiVoiceKey
            : previousSelection;

        if (desiredKey && desiredKey.startsWith("pocket:")) {
            const targetPocketId = desiredKey.slice("pocket:".length);
            const matchedPocket = pocketVoicesList.find((pv) => pv.voice_id === targetPocketId);
            if (matchedPocket) {
                aiVoiceSelectEl.value = `pocket:${matchedPocket.voice_id}`;
                setSettingsVoiceNote("", false);
            } else if (pocketTtsLoaded) {
                aiVoiceSelectEl.value = "auto";
                setSettingsVoiceNote(
                    isPocketTtsOnline
                        ? "Your selected Pocket TTS voice is unavailable. Using Auto-select."
                        : "Local Pocket TTS server is offline. Start it with start-tts.ps1 or use Auto-select.",
                    true
                );
            } else {
                aiVoiceSelectEl.value = "auto";
                setSettingsVoiceNote("", false);
            }
        } else if (desiredKey && desiredKey.startsWith("custom:")) {
            const targetPubId = desiredKey.slice("custom:".length);
            const matchedCustom = customVoicesList.find((cv) => cv.public_id === targetPubId);
            if (matchedCustom) {
                aiVoiceSelectEl.value = `custom:${matchedCustom.public_id}`;
                setSettingsVoiceNote("", false);
            } else if (customVoicesLoaded) {
                aiVoiceSelectEl.value = "auto";
                setSettingsVoiceNote(
                    "Your previously selected custom voice was removed or is unavailable. Using Auto-select.",
                    true
                );
            } else {
                aiVoiceSelectEl.value = "auto";
                setSettingsVoiceNote("", false);
            }
        } else if (desiredKey && desiredKey !== "auto") {
            const matchedVoice = findVoiceByKey(desiredKey, voices);
            if (matchedVoice) {
                aiVoiceSelectEl.value = getVoiceKey(matchedVoice);
                setSettingsVoiceNote("", false);
            } else {
                aiVoiceSelectEl.value = "auto";
                if (voices.length > 0) {
                    setSettingsVoiceNote(
                        "Your previously selected system voice is unavailable in this browser. Using Auto-select or pick another voice.",
                        true
                    );
                } else {
                    setSettingsVoiceNote("", false);
                }
            }
        } else {
            aiVoiceSelectEl.value = "auto";
            if (!speechSupported && customVoicesList.length === 0) {
                setSettingsVoiceNote("Text-to-speech is not supported in this browser.", false);
            } else {
                setSettingsVoiceNote("", false);
            }
        }
    }

    function stopPreviewAudio() {
        if (previewAudioEl) {
            try {
                previewAudioEl.pause();
                previewAudioEl.src = "";
            } catch (err) {
                // Ignore cleanup error
            }
            previewAudioEl = null;
        }
        if (previewAudioUrl) {
            URL.revokeObjectURL(previewAudioUrl);
            previewAudioUrl = null;
        }
    }

    function showCustomVoiceError(message) {
        if (customVoiceErrorTextEl) customVoiceErrorTextEl.textContent = message;
        if (customVoiceErrorEl) customVoiceErrorEl.classList.remove("d-none");
    }

    function clearCustomVoiceError() {
        if (customVoiceErrorEl) customVoiceErrorEl.classList.add("d-none");
        if (customVoiceErrorTextEl) customVoiceErrorTextEl.textContent = "";
    }

    function clearCustomSample() {
        if (customSampleTimerInterval) {
            window.clearInterval(customSampleTimerInterval);
            customSampleTimerInterval = null;
        }
        if (customSampleRecorder && customSampleRecorder.state !== "inactive") {
            try {
                customSampleRecorder.stop();
            } catch (err) {
                // Ignore stop error
            }
        }
        if (customSampleStream) {
            customSampleStream.getTracks().forEach((t) => {
                try {
                    t.stop();
                } catch (err) {
                    // Ignore
                }
            });
            customSampleStream = null;
        }
        customSampleRecorder = null;
        customSampleChunks = [];
        customSampleBlob = null;
        customSampleFilename = "";
        isRecordingCustomSample = false;
        if (customSamplePreviewUrl) {
            URL.revokeObjectURL(customSamplePreviewUrl);
            customSamplePreviewUrl = null;
        }
        if (customSamplePreviewAudioEl) {
            customSamplePreviewAudioEl.removeAttribute("src");
            customSamplePreviewAudioEl.load?.();
        }
        if (customSamplePreviewWrapEl) customSamplePreviewWrapEl.classList.add("d-none");
        if (customStopSampleBtn) customStopSampleBtn.classList.add("d-none");
        if (customRecordSampleBtn) customRecordSampleBtn.disabled = false;
        if (customSampleTimerEl) {
            customSampleTimerEl.classList.add("d-none");
            customSampleTimerEl.textContent = "0:00";
        }
        if (customAudioFileInputEl) customAudioFileInputEl.value = "";
        if (customSampleStatusEl) {
            customSampleStatusEl.textContent =
                "Provide a clear 10–30 second speech sample (WAV, WebM, OGG, MP3, or M4A, up to 10 MB).";
        }
    }

    function resetCustomVoiceCreator(hideCreator = true) {
        clearCustomSample();
        clearCustomVoiceError();
        if (customVoiceNameInputEl) customVoiceNameInputEl.value = "";
        if (customConsentCheckboxEl) customConsentCheckboxEl.checked = false;
        if (hideCreator && customVoiceCreatorEl) {
            customVoiceCreatorEl.classList.add("d-none");
        }
    }

    function setCustomSampleReady(blob, filename, statusLabel) {
        customSampleBlob = blob;
        customSampleFilename = filename;
        if (customSamplePreviewUrl) {
            URL.revokeObjectURL(customSamplePreviewUrl);
        }
        customSamplePreviewUrl = URL.createObjectURL(blob);
        if (customSamplePreviewAudioEl) {
            customSamplePreviewAudioEl.src = customSamplePreviewUrl;
        }
        if (customSamplePreviewWrapEl) customSamplePreviewWrapEl.classList.remove("d-none");
        if (customSampleStatusEl) customSampleStatusEl.textContent = statusLabel;
    }

    async function startCustomSampleRecording() {
        if (isRecordingCustomSample || isCreatingCustomVoice) return;
        clearCustomVoiceError();
        clearCustomSample();

        if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder !== "function") {
            showCustomVoiceError("Voice sample recording is not supported in this browser. Upload an audio file instead.");
            return;
        }

        try {
            customSampleStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            showCustomVoiceError(mapMicrophoneError(err));
            return;
        }

        try {
            const preferredMime = getSupportedAudioMimeType();
            customSampleRecorder = preferredMime
                ? new window.MediaRecorder(customSampleStream, { mimeType: preferredMime })
                : new window.MediaRecorder(customSampleStream);
        } catch (err) {
            clearCustomSample();
            showCustomVoiceError("Could not initialize audio recorder. Please upload an audio file instead.");
            return;
        }

        isRecordingCustomSample = true;
        customSampleChunks = [];
        customSampleStartedMs = Date.now();

        if (customRecordSampleBtn) customRecordSampleBtn.disabled = true;
        if (customStopSampleBtn) customStopSampleBtn.classList.remove("d-none");
        if (customSampleTimerEl) {
            customSampleTimerEl.textContent = "0:00";
            customSampleTimerEl.classList.remove("d-none");
        }
        if (customSampleStatusEl) {
            customSampleStatusEl.textContent = "Recording voice sample... Speak naturally for 10–30 seconds.";
        }

        customSampleRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
                customSampleChunks.push(ev.data);
            }
        };

        customSampleRecorder.onstop = () => {
            if (customSampleTimerInterval) {
                window.clearInterval(customSampleTimerInterval);
                customSampleTimerInterval = null;
            }
            if (customSampleStream) {
                customSampleStream.getTracks().forEach((t) => {
                    try {
                        t.stop();
                    } catch (err) {
                        // Ignore
                    }
                });
                customSampleStream = null;
            }
            isRecordingCustomSample = false;
            if (customRecordSampleBtn) customRecordSampleBtn.disabled = false;
            if (customStopSampleBtn) customStopSampleBtn.classList.add("d-none");

            const mime = customSampleRecorder?.mimeType || "audio/webm";
            const blob = new Blob(customSampleChunks, { type: mime });
            customSampleChunks = [];
            if (!blob || blob.size === 0) {
                showCustomVoiceError("Recorded sample is empty. Please try again.");
                return;
            }
            const ext = getAudioExtension(mime);
            setCustomSampleReady(blob, `custom-sample.${ext}`, "Recorded voice sample ready.");
        };

        customSampleTimerInterval = window.setInterval(() => {
            if (customSampleTimerEl) {
                customSampleTimerEl.textContent = formatVoiceDuration((Date.now() - customSampleStartedMs) / 1000);
            }
        }, 250);

        customSampleRecorder.start(250);
    }

    function stopCustomSampleRecording() {
        if (customSampleRecorder && customSampleRecorder.state !== "inactive") {
            customSampleRecorder.stop();
        }
    }

    function renderCustomVoicesList() {
        if (!customVoicesListEl) return;
        customVoicesListEl.innerHTML = "";

        if (emptyCustomVoicesEl) {
            emptyCustomVoicesEl.classList.toggle("d-none", customVoicesList.length > 0);
        }
        if (customVoiceConfigNoticeEl) {
            customVoiceConfigNoticeEl.classList.toggle("d-none", isCustomCloningConfigured);
        }
        if (addCustomVoiceBtn) {
            addCustomVoiceBtn.disabled = !isCustomCloningConfigured;
            if (!isCustomCloningConfigured && customVoiceCreatorEl) {
                customVoiceCreatorEl.classList.add("d-none");
            }
        }

        customVoicesList.forEach((cv) => {
            const voiceOptionVal = `custom:${cv.public_id}`;
            const isSelected = activeAiVoiceKey === voiceOptionVal;

            const li = document.createElement("li");
            li.className = `aic-custom-voice-row${isSelected ? " is-selected" : ""}`;
            li.setAttribute("data-custom-voice-id", cv.public_id);

            const meta = document.createElement("div");
            meta.className = "aic-custom-voice-meta";

            const titleRow = document.createElement("div");
            titleRow.className = "aic-custom-voice-title";

            const nameSpan = document.createElement("span");
            nameSpan.textContent = cv.name;

            const badge = document.createElement("span");
            badge.className = "aic-voice-type-badge";
            badge.textContent = "Custom";

            titleRow.appendChild(nameSpan);
            titleRow.appendChild(badge);

            const sub = document.createElement("small");
            sub.className = "text-muted-custom";
            const langCount = Array.isArray(cv.supported_languages) ? cv.supported_languages.length : 0;
            sub.textContent = langCount > 0 ? `Custom cloned voice • ${langCount} languages` : "Custom cloned voice";

            meta.appendChild(titleRow);
            meta.appendChild(sub);

            const actions = document.createElement("div");
            actions.className = "aic-custom-voice-actions";

            const previewBtn = document.createElement("button");
            previewBtn.type = "button";
            previewBtn.className = "aic-msg-action-btn";
            previewBtn.setAttribute("data-custom-voice-action", "preview");
            previewBtn.textContent = "Preview";
            previewBtn.addEventListener("click", () => previewCustomVoice(cv.public_id, previewBtn));

            const selectBtn = document.createElement("button");
            selectBtn.type = "button";
            selectBtn.className = "aic-msg-action-btn";
            selectBtn.setAttribute("data-custom-voice-action", "select");
            selectBtn.textContent = isSelected ? "Selected" : "Select";
            selectBtn.disabled = isSelected;
            selectBtn.addEventListener("click", () => {
                activeAiVoiceKey = voiceOptionVal;
                try {
                    localStorage.setItem("aic-ai-voice", voiceOptionVal);
                } catch (err) {
                    // Ignore storage errors
                }
                clearAllTtsWarnings();
                populateAiVoiceOptions();
                renderCustomVoicesList();
                showNotice(`AI Voice set to ${cv.name} (Custom).`);
            });

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.className = "aic-msg-action-btn is-danger";
            deleteBtn.setAttribute("data-custom-voice-action", "delete");
            deleteBtn.textContent = "Delete";
            deleteBtn.addEventListener("click", () => handleDeleteCustomVoice(cv, deleteBtn));

            actions.appendChild(previewBtn);
            actions.appendChild(selectBtn);
            actions.appendChild(deleteBtn);

            li.appendChild(meta);
            li.appendChild(actions);
            customVoicesListEl.appendChild(li);
        });
    }

    async function loadCustomVoices() {
        try {
            const resp = await fetch("/settings/api/custom-voices");
            if (!resp.ok) return;
            const data = await resp.json().catch(() => ({}));
            customVoicesList = Array.isArray(data.voices) ? data.voices : [];
            isCustomCloningConfigured = Boolean(data.cloning_configured);
            customVoicesLoaded = true;
            populateAiVoiceOptions();
            renderCustomVoicesList();
        } catch (err) {
            // Keep existing system voices operational if endpoint fetch fails
        }
    }

    async function handleCreateCustomVoice() {
        if (isCreatingCustomVoice) return;
        clearCustomVoiceError();

        const voiceName = (customVoiceNameInputEl?.value || "").trim();
        if (!voiceName) {
            showCustomVoiceError("Please enter a name for your custom voice.");
            return;
        }
        if (!customSampleBlob) {
            showCustomVoiceError("Please record a voice sample or upload an audio file first.");
            return;
        }
        if (!customConsentCheckboxEl?.checked) {
            showCustomVoiceError(
                "You must confirm that you own this voice or have explicit permission from the speaker."
            );
            return;
        }

        isCreatingCustomVoice = true;
        const btnLabel = createCustomVoiceBtn?.querySelector("span");
        if (createCustomVoiceBtn) createCustomVoiceBtn.disabled = true;
        if (btnLabel) btnLabel.textContent = "Cloning voice...";

        try {
            const formData = new FormData();
            formData.append("name", voiceName);
            formData.append("consent_confirmed", "true");
            formData.append("audio", customSampleBlob, customSampleFilename || "custom-sample.webm");

            const resp = await fetch("/settings/api/custom-voices", {
                method: "POST",
                body: formData,
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                showCustomVoiceError(data.error || "Could not create custom voice.");
                return;
            }

            if (data.voice) {
                customVoicesList = [data.voice, ...customVoicesList];
                activeAiVoiceKey = `custom:${data.voice.public_id}`;
                try {
                    localStorage.setItem("aic-ai-voice", activeAiVoiceKey);
                } catch (err) {
                    // Ignore storage errors
                }
            }
            resetCustomVoiceCreator(true);
            populateAiVoiceOptions();
            renderCustomVoicesList();
            showNotice(`Custom voice "${data.voice?.name || voiceName}" saved and selected.`);
        } catch (err) {
            showCustomVoiceError("Network error while creating custom voice.");
        } finally {
            isCreatingCustomVoice = false;
            if (createCustomVoiceBtn) createCustomVoiceBtn.disabled = false;
            if (btnLabel) btnLabel.textContent = "Save Custom Voice";
        }
    }

    async function handleDeleteCustomVoice(customVoice, deleteBtn) {
        if (!customVoice?.public_id) return;
        if (deleteBtn) deleteBtn.disabled = true;

        try {
            const resp = await fetch(
                `/settings/api/custom-voices/${encodeURIComponent(customVoice.public_id)}`,
                { method: "DELETE" }
            );
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                showNotice(data.error || "Could not delete custom voice.");
                if (deleteBtn) deleteBtn.disabled = false;
                return;
            }

            customVoicesList = customVoicesList.filter((cv) => cv.public_id !== customVoice.public_id);
            if (activeAiVoiceKey === `custom:${customVoice.public_id}`) {
                stopSpeech();
                switchToAutoSelectVoice();
            }
            populateAiVoiceOptions();
            renderCustomVoicesList();
            showNotice(`Custom voice "${customVoice.name}" deleted.`);
        } catch (err) {
            showNotice("Network error while deleting custom voice.");
            if (deleteBtn) deleteBtn.disabled = false;
        }
    }

    async function previewCustomVoice(publicId, triggerBtn = null) {
        stopSpeech();
        stopPreviewAudio();
        clearCustomVoiceError();

        const previewLang = preferredLanguageSelectEl?.value || activePreferredLanguage || "English";
        const customVoice = customVoicesList.find((cv) => cv.public_id === publicId);
        if (
            customVoice &&
            Array.isArray(customVoice.supported_languages) &&
            customVoice.supported_languages.length > 0 &&
            !customVoice.supported_languages.includes(previewLang)
        ) {
            const msg = `Custom voice "${customVoice.name}" does not support ${previewLang}.`;
            setSettingsVoiceNote(msg, true);
            showNotice(msg);
            return;
        }

        const origLabel = triggerBtn ? triggerBtn.textContent : "";
        if (triggerBtn) {
            triggerBtn.disabled = true;
            if (triggerBtn === previewVoiceBtn) {
                const sp = triggerBtn.querySelector("span");
                if (sp) sp.textContent = "Playing...";
            } else {
                triggerBtn.textContent = "Playing...";
            }
        }

        const restoreBtn = () => {
            if (!triggerBtn) return;
            triggerBtn.disabled = false;
            if (triggerBtn === previewVoiceBtn) {
                const sp = triggerBtn.querySelector("span");
                if (sp) sp.textContent = "Preview Voice";
            } else {
                triggerBtn.textContent = origLabel || "Preview";
            }
        };

        try {
            const resp = await fetch(`/settings/api/custom-voices/${encodeURIComponent(publicId)}/speak`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ language: previewLang }),
            });
            if (!resp.ok) {
                const errData = await resp.json().catch(() => ({}));
                const errMsg = errData.error || "Could not preview this custom voice.";
                setSettingsVoiceNote(errMsg, true);
                showNotice(errMsg);
                restoreBtn();
                return;
            }

            const audioBlob = await resp.blob();
            previewAudioUrl = URL.createObjectURL(audioBlob);
            previewAudioEl = new Audio(previewAudioUrl);
            previewAudioEl.onended = () => {
                stopPreviewAudio();
                restoreBtn();
            };
            previewAudioEl.onerror = () => {
                stopPreviewAudio();
                restoreBtn();
                showNotice("Unable to play custom voice preview.");
            };
            await previewAudioEl.play();
        } catch (err) {
            stopPreviewAudio();
            restoreBtn();
            showNotice("Could not preview custom voice.");
        }
    }

    function clearTtsRowWarning(row) {
        row?.querySelector(".aic-tts-warning")?.remove();
    }

    function clearAllTtsWarnings() {
        messagesListEl?.querySelectorAll(".aic-tts-warning").forEach((el) => el.remove());
    }

    function showTtsRowWarning(row, messageText, onUseAutoSelect) {
        if (!row) return;
        clearTtsRowWarning(row);
        const stack = row.querySelector(".aic-msg-stack");
        if (!stack) return;

        const warn = document.createElement("div");
        warn.className = "aic-tts-warning";
        warn.setAttribute("role", "status");

        const copy = document.createElement("span");
        copy.textContent = messageText;
        warn.appendChild(copy);

        if (typeof onUseAutoSelect === "function") {
            const autoBtn = document.createElement("button");
            autoBtn.type = "button";
            autoBtn.className = "aic-tts-auto-btn";
            autoBtn.textContent = "Use Auto-select";
            autoBtn.addEventListener("click", () => {
                onUseAutoSelect();
            });
            warn.appendChild(autoBtn);
        }

        stack.appendChild(warn);
    }

    function switchToAutoSelectVoice() {
        activeAiVoiceKey = "auto";
        try {
            localStorage.setItem("aic-ai-voice", "auto");
        } catch (err) {
            // Ignore storage restrictions
        }
        if (aiVoiceSelectEl) {
            aiVoiceSelectEl.value = "auto";
        }
        setSettingsVoiceNote("", false);
        clearAllTtsWarnings();
    }

    async function loadPocketTtsVoices() {
        const client = window.AICirclePocketTTS;
        if (!client) return;

        try {
            const data = await client.listVoices();
            pocketVoicesList = Array.isArray(data.voices) ? data.voices : [];
            isPocketTtsOnline = true;
            pocketTtsLoaded = true;
            if (pocketStatusBadgeEl) {
                pocketStatusBadgeEl.textContent = "Online";
            }
            if (pocketStatusNoteEl) pocketStatusNoteEl.classList.add("d-none");
            if (pocketVoiceSelectEl) {
                const prev = pocketVoiceSelectEl.value || "alba";
                pocketVoiceSelectEl.innerHTML = "";
                pocketVoicesList.forEach((pv) => {
                    const opt = document.createElement("option");
                    opt.value = pv.voice_id;
                    opt.textContent = pv.type === "custom" ? `${pv.name} (Custom)` : pv.name;
                    pocketVoiceSelectEl.appendChild(opt);
                });
                if (pocketVoicesList.some((pv) => pv.voice_id === prev)) {
                    pocketVoiceSelectEl.value = prev;
                }
            }
        } catch (err) {
            pocketVoicesList = [];
            isPocketTtsOnline = false;
            pocketTtsLoaded = true;
            if (pocketStatusBadgeEl) {
                pocketStatusBadgeEl.textContent = "Offline";
            }
            if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                pocketStatusNoteTextEl.textContent =
                    "Local Pocket TTS server is offline. Run .\\start-tts.ps1 to enable port 8005.";
                pocketStatusNoteEl.classList.remove("d-none");
            }
        }
        populateAiVoiceOptions();
    }

    async function previewPocketVoice(voiceId, text = null, triggerBtn = null) {
        const client = window.AICirclePocketTTS;
        if (!client) {
            showNotice("Local Pocket TTS client is not loaded.");
            return;
        }
        stopSpeech();
        stopPreviewAudio();

        const sampleText = (text || "").trim() || VOICE_PREVIEW_SAMPLES.English;
        const origLabel = triggerBtn ? triggerBtn.textContent : "";
        if (triggerBtn) {
            triggerBtn.disabled = true;
            const sp = triggerBtn.querySelector("span");
            if (sp) sp.textContent = "Generating...";
        }

        const restoreBtn = () => {
            if (!triggerBtn) return;
            triggerBtn.disabled = false;
            const sp = triggerBtn.querySelector("span");
            if (sp) sp.textContent = origLabel.trim() || "Speak";
        };

        try {
            const wavBlob = await client.synthesize(sampleText, voiceId || "alba");
            previewAudioUrl = URL.createObjectURL(wavBlob);
            previewAudioEl = new Audio(previewAudioUrl);
            previewAudioEl.onended = () => {
                stopPreviewAudio();
                restoreBtn();
            };
            previewAudioEl.onerror = () => {
                stopPreviewAudio();
                restoreBtn();
                showNotice("Unable to play local Pocket TTS audio.");
            };
            if (pocketStatusNoteEl) pocketStatusNoteEl.classList.add("d-none");
            await previewAudioEl.play();
        } catch (err) {
            stopPreviewAudio();
            restoreBtn();
            const errMsg = err?.message || "Could not synthesize speech via Local Pocket TTS.";
            setSettingsVoiceNote(errMsg, true);
            if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                pocketStatusNoteTextEl.textContent = errMsg;
                pocketStatusNoteEl.classList.remove("d-none");
            }
            showNotice(errMsg);
        }
    }

    async function previewSelectedAiVoice() {
        const selectedKey = aiVoiceSelectEl ? (aiVoiceSelectEl.value || "auto") : activeAiVoiceKey;
        if (selectedKey && selectedKey.startsWith("pocket:")) {
            const voiceId = selectedKey.slice("pocket:".length);
            return previewPocketVoice(voiceId, VOICE_PREVIEW_SAMPLES.English, previewVoiceBtn);
        }
        if (selectedKey && selectedKey.startsWith("custom:")) {
            const publicId = selectedKey.slice("custom:".length);
            return previewCustomVoice(publicId, previewVoiceBtn);
        }

        if (!isSpeechSynthesisSupported()) {
            showNotice("Text-to-speech is not supported in this browser.");
            setSettingsVoiceNote("Text-to-speech is not supported in this browser.", false);
            return;
        }

        stopSpeech();
        stopPreviewAudio();
        const voices = await waitForSpeechVoices();
        populateAiVoiceOptions();

        let chosenVoice = null;
        let previewLang = preferredLanguageSelectEl?.value || activePreferredLanguage || "English";
        let langTag = (LANGUAGE_TTS_CODES[previewLang] || ["en-us"])[0];

        if (selectedKey !== "auto") {
            chosenVoice = findVoiceByKey(selectedKey, voices);
            if (!chosenVoice) {
                const msg = "Selected voice is currently unavailable. Choose another voice or Auto-select.";
                setSettingsVoiceNote(msg, true);
                showNotice(msg);
                return;
            }
            previewLang = formatVoiceLanguageLabel(chosenVoice.lang);
            langTag = chosenVoice.lang || langTag;
        } else {
            const autoSel = selectBestVoiceForLanguage(previewLang, voices);
            if (autoSel.unavailableReason) {
                setSettingsVoiceNote(autoSel.unavailableReason, false);
                showNotice(autoSel.unavailableReason);
                return;
            }
            chosenVoice = autoSel.voice;
            langTag = autoSel.langTag;
        }

        setSettingsVoiceNote("", false);
        const sampleText = VOICE_PREVIEW_SAMPLES[previewLang] || VOICE_PREVIEW_SAMPLES.English;
        const previewBtnLabel = previewVoiceBtn?.querySelector("span");
        if (previewVoiceBtn) previewVoiceBtn.disabled = true;
        if (previewBtnLabel) previewBtnLabel.textContent = "Playing...";

        const resetPreviewBtn = () => {
            if (previewVoiceBtn) previewVoiceBtn.disabled = false;
            if (previewBtnLabel) previewBtnLabel.textContent = "Preview Voice";
        };

        try {
            const utt = new window.SpeechSynthesisUtterance(sampleText);
            utt.lang = chosenVoice?.lang || langTag;
            if (chosenVoice) utt.voice = chosenVoice;
            utt.onend = resetPreviewBtn;
            utt.onerror = (event) => {
                resetPreviewBtn();
                const code = event?.error || "";
                if (code !== "canceled" && code !== "interrupted") {
                    const errText = "Could not preview this voice in your browser.";
                    setSettingsVoiceNote(errText, selectedKey !== "auto");
                    showNotice(errText);
                }
            };
            window.speechSynthesis.speak(utt);
        } catch (err) {
            resetPreviewBtn();
            showNotice("Unable to preview voice in this browser.");
        }
    }

    function detectSpeechLanguage(text, row, message) {
        const sample = String(text || "");
        if (/[\u0B80-\u0BFF]/.test(sample)) return "Tamil";
        if (/[\u0900-\u097F]/.test(sample)) return "Hindi";
        if (/[\u0C00-\u0C7F]/.test(sample)) return "Telugu";
        if (/[\u0D00-\u0D7F]/.test(sample)) return "Malayalam";
        if (/[\u0980-\u09FF]/.test(sample)) return "Bengali";
        if (/[\u0600-\u06FF]/.test(sample)) return "Arabic";
        if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(sample)) return "Korean";
        if (/[\u3040-\u30FF]/.test(sample)) return "Japanese";
        if (/[\u4E00-\u9FFF]/.test(sample)) return "Chinese";
        if (/[\u0400-\u04FF]/.test(sample)) return "Russian";

        if (
            activeAutoTranslate &&
            !row?._showingOriginal &&
            message?.translation?.translated_content &&
            message.translation.target_language
        ) {
            return message.translation.target_language;
        }

        if (LATIN_SCRIPT_LANGUAGES.has(activePreferredLanguage)) {
            return activePreferredLanguage;
        }
        return "English";
    }

    function waitForSpeechVoices(timeoutMs = 450) {
        if (!isSpeechSynthesisSupported()) return Promise.resolve([]);
        const initial = window.speechSynthesis.getVoices?.() || [];
        if (initial.length > 0) {
            return Promise.resolve(initial);
        }

        return new Promise((resolve) => {
            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                try {
                    window.speechSynthesis.removeEventListener?.("voiceschanged", finish);
                } catch (err) {
                    // Ignore listener cleanup errors
                }
                resolve(window.speechSynthesis.getVoices?.() || []);
            };

            try {
                window.speechSynthesis.addEventListener?.("voiceschanged", finish, { once: true });
            } catch (err) {
                // Ignore if speechSynthesis does not implement EventTarget
            }
            window.setTimeout(finish, timeoutMs);
        });
    }

    function selectBestVoiceForLanguage(targetLang, voices) {
        const candidates = LANGUAGE_TTS_CODES[targetLang] || ["en-us", "en"];
        const primaryLangTag = candidates[0];
        const baseCode = primaryLangTag.split("-")[0];
        const langLower = String(targetLang || "English").toLowerCase();

        if (!Array.isArray(voices) || voices.length === 0) {
            return { voice: null, langTag: primaryLangTag, unavailableReason: null };
        }

        const normalized = voices.map((v) => ({
            voice: v,
            lang: String(v.lang || "").toLowerCase().replace(/_/g, "-"),
            name: String(v.name || "").toLowerCase(),
        }));

        // Strictly match voices belonging to targetLang's language family only
        const matching = normalized.filter(
            (entry) =>
                entry.lang === baseCode ||
                entry.lang.startsWith(`${baseCode}-`) ||
                (!entry.lang && entry.name.includes(langLower))
        );

        if (matching.length === 0) {
            return {
                voice: null,
                langTag: primaryLangTag,
                unavailableReason: `No ${targetLang} voice is available in your browser or OS for speech playback.`,
            };
        }

        matching.sort((a, b) => {
            const rankA = candidates.indexOf(a.lang);
            const rankB = candidates.indexOf(b.lang);
            const scoreA = rankA === -1 ? 99 : rankA;
            const scoreB = rankB === -1 ? 99 : rankB;
            if (scoreA !== scoreB) return scoreA - scoreB;
            if (Boolean(a.voice.localService) !== Boolean(b.voice.localService)) {
                return a.voice.localService ? -1 : 1;
            }
            return (a.voice.default ? 0 : 1) - (b.voice.default ? 0 : 1);
        });

        const chosen = matching[0].voice;
        return {
            voice: chosen,
            langTag: chosen.lang || primaryLangTag,
            unavailableReason: null,
        };
    }

    function splitIntoSpeechChunks(text, maxLen = 220) {
        const clean = String(text || "").trim();
        if (!clean) return [];
        if (clean.length <= maxLen) return [clean];

        const sentences = clean.match(/[^.!?।。！？]+[.!?।。！？]*\s*/g) || [clean];
        const chunks = [];
        let current = "";

        sentences.forEach((sentence) => {
            const piece = sentence.trim();
            if (!piece) return;
            if (current && current.length + piece.length + 1 > maxLen) {
                chunks.push(current);
                current = piece;
            } else {
                current = current ? `${current} ${piece}` : piece;
            }
        });
        if (current) chunks.push(current);
        return chunks.length > 0 ? chunks : [clean];
    }

    function updateTtsRowUI(row, state) {
        if (!row) return;
        const speakBtn = row.querySelector("[data-tts-action='speak']");
        const stopBtn = row.querySelector("[data-tts-action='stop']");
        const statusEl = row.querySelector(".aic-tts-status");
        const statusTextEl = row.querySelector(".aic-tts-status-text");

        row.classList.toggle("is-tts-speaking", state === "speaking");
        row.classList.toggle("is-tts-paused", state === "paused");

        if (speakBtn) {
            speakBtn.classList.toggle("is-speaking", state === "speaking");
            speakBtn.classList.toggle("is-paused", state === "paused");
            if (state === "speaking") {
                speakBtn.innerHTML = '<i class="bi bi-pause-fill" aria-hidden="true"></i><span>Pause</span>';
                speakBtn.setAttribute("aria-label", "Pause speech");
            } else if (state === "paused") {
                speakBtn.innerHTML = '<i class="bi bi-play-fill" aria-hidden="true"></i><span>Resume</span>';
                speakBtn.setAttribute("aria-label", "Resume speech");
            } else {
                speakBtn.innerHTML = '<i class="bi bi-volume-up-fill" aria-hidden="true"></i><span>Speak</span>';
                speakBtn.setAttribute("aria-label", "Read AI reply aloud");
            }
        }

        if (stopBtn) {
            stopBtn.classList.toggle("d-none", state === "idle");
        }

        if (statusEl) {
            statusEl.classList.toggle("d-none", state === "idle");
        }
        if (statusTextEl) {
            statusTextEl.textContent = state === "paused" ? "Paused" : "Speaking...";
        }
    }

    function stopSpeech() {
        activeTtsSessionGen += 1;
        if (activeTtsFetchAbort) {
            try {
                activeTtsFetchAbort.abort();
            } catch (err) {
                // Ignore abort errors
            }
            activeTtsFetchAbort = null;
        }
        if (activeTtsAudio) {
            try {
                activeTtsAudio.pause();
                activeTtsAudio.src = "";
            } catch (err) {
                // Ignore audio cleanup errors
            }
            activeTtsAudio = null;
        }
        if (activeTtsAudioUrl) {
            URL.revokeObjectURL(activeTtsAudioUrl);
            activeTtsAudioUrl = null;
        }
        const prevRow = activeTtsRow;
        activeTtsRow = null;
        activeTtsMessageId = null;
        activeTtsState = "idle";
        if (prevRow) {
            updateTtsRowUI(prevRow, "idle");
        }
        if (window.speechSynthesis) {
            try {
                window.speechSynthesis.cancel();
            } catch (err) {
                // Ignore synthesis cancel errors
            }
        }
    }

    function pauseSpeech() {
        if (activeTtsState !== "speaking" || !activeTtsRow) {
            return;
        }
        if (activeTtsAudio) {
            try {
                activeTtsAudio.pause();
                activeTtsState = "paused";
                updateTtsRowUI(activeTtsRow, "paused");
            } catch (err) {
                stopSpeech();
            }
            return;
        }
        if (!isSpeechSynthesisSupported()) return;
        try {
            window.speechSynthesis.pause();
            activeTtsState = "paused";
            updateTtsRowUI(activeTtsRow, "paused");
        } catch (err) {
            stopSpeech();
        }
    }

    function resumeSpeech() {
        if (activeTtsState !== "paused" || !activeTtsRow) {
            return;
        }
        if (activeTtsAudio) {
            try {
                const playPromise = activeTtsAudio.play();
                activeTtsState = "speaking";
                updateTtsRowUI(activeTtsRow, "speaking");
                if (playPromise && typeof playPromise.catch === "function") {
                    playPromise.catch(() => stopSpeech());
                }
            } catch (err) {
                stopSpeech();
            }
            return;
        }
        if (!isSpeechSynthesisSupported()) return;
        try {
            window.speechSynthesis.resume();
            activeTtsState = "speaking";
            updateTtsRowUI(activeTtsRow, "speaking");
        } catch (err) {
            stopSpeech();
        }
    }

    async function speakWithCustomVoice(row, message, speakableText, publicId, sessionGen) {
        if (!customVoicesLoaded) {
            await loadCustomVoices();
            if (sessionGen !== activeTtsSessionGen) return;
        }

        const customVoice = customVoicesList.find((cv) => cv.public_id === publicId);
        const speechLang = detectSpeechLanguage(speakableText, row, message);

        if (!customVoice) {
            stopSpeech();
            const warnMsg = `Your selected custom voice is unavailable. Switch to Auto-select to hear this ${speechLang} reply.`;
            showTtsRowWarning(row, warnMsg, () => {
                switchToAutoSelectVoice();
                speakMessageRow(row, message);
            });
            showNotice(warnMsg);
            return;
        }

        if (
            Array.isArray(customVoice.supported_languages) &&
            customVoice.supported_languages.length > 0 &&
            !customVoice.supported_languages.includes(speechLang)
        ) {
            stopSpeech();
            const warnMsg = `Custom voice "${customVoice.name}" does not support ${speechLang}.`;
            showTtsRowWarning(row, warnMsg, () => {
                switchToAutoSelectVoice();
                speakMessageRow(row, message);
            });
            showNotice(`${warnMsg} Try Auto-select.`);
            return;
        }

        const controller = typeof AbortController === "function" ? new AbortController() : null;
        activeTtsFetchAbort = controller;

        try {
            const resp = await fetch(`/settings/api/custom-voices/${encodeURIComponent(publicId)}/speak`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: speakableText,
                    language: speechLang,
                }),
                ...(controller ? { signal: controller.signal } : {}),
            });
            if (sessionGen !== activeTtsSessionGen) return;
            activeTtsFetchAbort = null;

            if (!resp.ok) {
                const errData = await resp.json().catch(() => ({}));
                const warnMsg = errData.error || "Could not synthesize speech with this custom voice.";
                stopSpeech();
                showTtsRowWarning(row, warnMsg, () => {
                    switchToAutoSelectVoice();
                    speakMessageRow(row, message);
                });
                showNotice(warnMsg);
                return;
            }

            const audioBlob = await resp.blob();
            if (sessionGen !== activeTtsSessionGen) return;

            const audioUrl = URL.createObjectURL(audioBlob);
            activeTtsAudioUrl = audioUrl;
            const audio = new Audio(audioUrl);
            activeTtsAudio = audio;

            audio.onended = () => {
                if (sessionGen === activeTtsSessionGen) {
                    stopSpeech();
                }
            };
            audio.onerror = () => {
                if (sessionGen === activeTtsSessionGen) {
                    stopSpeech();
                    showNotice("Unable to play custom voice audio.");
                }
            };

            await audio.play();
        } catch (err) {
            if (err?.name === "AbortError" || sessionGen !== activeTtsSessionGen) {
                return;
            }
            stopSpeech();
            const msg =
                err?.name === "NotAllowedError"
                    ? "Click Speak to allow audio playback in your browser."
                    : "Unable to generate custom voice speech right now.";
            showTtsRowWarning(row, msg, () => {
                switchToAutoSelectVoice();
                speakMessageRow(row, message);
            });
            showNotice(msg);
        }
    }

    async function speakWithPocketVoice(row, message, speakableText, pocketVoiceId, sessionGen) {
        const client = window.AICirclePocketTTS;
        if (!client) {
            stopSpeech();
            showNotice("Local Pocket TTS client is unavailable.");
            return;
        }

        const speechLang = detectSpeechLanguage(speakableText, row, message);
        if (!LATIN_SCRIPT_LANGUAGES.has(speechLang)) {
            stopSpeech();
            const warnMsg = `Local Pocket TTS does not support ${speechLang} text. Switch to Auto-select to hear this reply.`;
            showTtsRowWarning(row, warnMsg, () => {
                switchToAutoSelectVoice();
                speakMessageRow(row, message);
            });
            showNotice(warnMsg);
            return;
        }

        const controller = typeof AbortController === "function" ? new AbortController() : null;
        activeTtsFetchAbort = controller;

        try {
            const wavBlob = await client.synthesize(
                speakableText,
                pocketVoiceId || "alba",
                controller ? controller.signal : null
            );
            if (sessionGen !== activeTtsSessionGen) return;
            activeTtsFetchAbort = null;

            const audioUrl = URL.createObjectURL(wavBlob);
            activeTtsAudioUrl = audioUrl;
            const audio = new Audio(audioUrl);
            activeTtsAudio = audio;

            audio.onended = () => {
                if (sessionGen === activeTtsSessionGen) {
                    stopSpeech();
                }
            };
            audio.onerror = () => {
                if (sessionGen === activeTtsSessionGen) {
                    stopSpeech();
                    showNotice("Unable to play Local Pocket TTS audio.");
                }
            };

            await audio.play();
        } catch (err) {
            if (err?.name === "AbortError" || sessionGen !== activeTtsSessionGen) {
                return;
            }
            stopSpeech();
            const msg = err?.message || "Local Pocket TTS server on port 8005 is unavailable.";
            showTtsRowWarning(row, msg, () => {
                switchToAutoSelectVoice();
                speakMessageRow(row, message);
            });
            showNotice(msg);
        }
    }

    async function speakMessageRow(row, message) {
        if (!row || !message || message.role !== "assistant") return;

        const isCustomSelected = Boolean(activeAiVoiceKey && activeAiVoiceKey.startsWith("custom:"));
        const isPocketSelected = Boolean(activeAiVoiceKey && activeAiVoiceKey.startsWith("pocket:"));
        if (!isCustomSelected && !isPocketSelected && !isSpeechSynthesisSupported()) {
            showNotice("Text-to-speech is not supported in this browser.");
            return;
        }

        if (activeTtsRow === row) {
            if (activeTtsState === "speaking") {
                pauseSpeech();
                return;
            }
            if (activeTtsState === "paused") {
                resumeSpeech();
                return;
            }
        }

        const speakableText = extractSpeakableText(getDisplayedMessageText(row, message));
        if (!speakableText) {
            showNotice("There is no readable text in this AI response.");
            return;
        }

        stopSpeech();
        stopPreviewAudio();
        clearTtsRowWarning(row);
        const sessionGen = activeTtsSessionGen;
        activeTtsRow = row;
        activeTtsMessageId = message.id || null;
        activeTtsState = "speaking";
        updateTtsRowUI(row, "speaking");

        if (isPocketSelected) {
            const pocketVoiceId = activeAiVoiceKey.slice("pocket:".length);
            await speakWithPocketVoice(row, message, speakableText, pocketVoiceId, sessionGen);
            return;
        }

        if (isCustomSelected) {
            const publicId = activeAiVoiceKey.slice("custom:".length);
            await speakWithCustomVoice(row, message, speakableText, publicId, sessionGen);
            return;
        }

        const voices = await waitForSpeechVoices();
        if (sessionGen !== activeTtsSessionGen) {
            return;
        }

        const speechLang = detectSpeechLanguage(speakableText, row, message);
        let voice = null;
        let langTag = (LANGUAGE_TTS_CODES[speechLang] || ["en-us"])[0];
        let unavailableReason = null;

        if (activeAiVoiceKey && activeAiVoiceKey !== "auto") {
            const customVoice = findVoiceByKey(activeAiVoiceKey, voices);
            if (!customVoice) {
                stopSpeech();
                const warnMsg = `Your selected custom voice is unavailable. Switch to Auto-select to hear this ${speechLang} reply.`;
                showTtsRowWarning(row, warnMsg, () => {
                    switchToAutoSelectVoice();
                    speakMessageRow(row, message);
                });
                showNotice(warnMsg);
                return;
            }
            if (!doesVoiceSupportLanguage(customVoice, speechLang)) {
                stopSpeech();
                const warnMsg = `Selected voice "${customVoice.name}" does not support ${speechLang}.`;
                showTtsRowWarning(row, warnMsg, () => {
                    switchToAutoSelectVoice();
                    speakMessageRow(row, message);
                });
                showNotice(`${warnMsg} Try Auto-select.`);
                return;
            }
            voice = customVoice;
            langTag = customVoice.lang || langTag;
        } else {
            const autoResult = selectBestVoiceForLanguage(speechLang, voices);
            voice = autoResult.voice;
            langTag = autoResult.langTag;
            unavailableReason = autoResult.unavailableReason;
        }

        if (unavailableReason) {
            stopSpeech();
            showTtsRowWarning(row, unavailableReason, null);
            showNotice(unavailableReason);
            return;
        }

        const chunks = splitIntoSpeechChunks(speakableText);
        if (chunks.length === 0) {
            stopSpeech();
            return;
        }

        const speakChunkAt = (chunkIdx) => {
            if (sessionGen !== activeTtsSessionGen) return;
            if (chunkIdx >= chunks.length) {
                stopSpeech();
                return;
            }

            try {
                const utterance = new window.SpeechSynthesisUtterance(chunks[chunkIdx]);
                utterance.lang = voice?.lang || langTag;
                if (voice) {
                    utterance.voice = voice;
                }
                utterance.rate = 1;

                utterance.onend = () => {
                    if (sessionGen !== activeTtsSessionGen) return;
                    speakChunkAt(chunkIdx + 1);
                };

                utterance.onerror = (event) => {
                    if (sessionGen !== activeTtsSessionGen) return;
                    const errCode = event?.error || "";
                    if (errCode === "canceled" || errCode === "interrupted") {
                        return;
                    }
                    stopSpeech();
                    if (errCode === "not-allowed") {
                        showNotice("Click Speak to allow audio playback in your browser.");
                    } else {
                        showNotice("Unable to read this AI reply aloud with the available browser voice.");
                    }
                };

                window.speechSynthesis.speak(utterance);
            } catch (err) {
                stopSpeech();
                showNotice("Speech synthesis failed in this browser.");
            }
        };

        speakChunkAt(0);
    }

    function maybeAutoReadAssistantMessage(row, message) {
        if (!activeAutoReadAi || !row || !message || message.role !== "assistant") {
            return;
        }
        if (message.id && autoSpokenMessageIds.has(message.id)) {
            return;
        }
        if (message.id) {
            autoSpokenMessageIds.add(message.id);
        }
        speakMessageRow(row, message);
    }

    function scrollChatToBottom() {
        if (!chatCanvas) return;
        chatCanvas.scrollTop = chatCanvas.scrollHeight;
    }

    function computeIsOwnMessage(message) {
        if (message.role !== "user") return false;
        if (currentUserProfile && message.sender?.public_id) {
            return currentUserProfile.public_id === message.sender.public_id;
        }
        return Boolean(message.can_edit);
    }

    function computeCanEdit(message) {
        if (message?.voice_attachment) {
            return false;
        }
        if (typeof message.can_edit === "boolean" && message.sender?.public_id === undefined) {
            return message.can_edit;
        }
        return computeIsOwnMessage(message);
    }

    function formatVoiceDuration(seconds) {
        if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) {
            return "";
        }
        const total = Math.max(0, Math.round(Number(seconds)));
        const mins = Math.floor(total / 60);
        const secs = total % 60;
        return `${mins}:${String(secs).padStart(2, "0")}`;
    }

    function buildVoiceAudioUrl(conversationId, token) {
        const base = `/chat/api/conversations/${encodeURIComponent(conversationId)}/audio/${encodeURIComponent(token)}`;
        if (activeShareToken) {
            return `${base}?share=${encodeURIComponent(activeShareToken)}`;
        }
        return base;
    }

    function createVoicePlayerElement(message) {
        const va = message.voice_attachment;
        const convId = activeConversation?.id || message.conversation_id;

        const container = document.createElement("div");
        container.className = "aic-voice-player";

        const head = document.createElement("div");
        head.className = "aic-voice-player-head";

        const label = document.createElement("span");
        label.className = "aic-voice-player-label";
        label.innerHTML = '<i class="bi bi-mic-fill" aria-hidden="true"></i><span>Voice message</span>';
        head.appendChild(label);

        const formattedDuration = formatVoiceDuration(va.duration_seconds);
        if (formattedDuration) {
            const durSpan = document.createElement("span");
            durSpan.className = "aic-voice-player-duration";
            durSpan.textContent = formattedDuration;
            head.appendChild(durSpan);
        }

        const audio = document.createElement("audio");
        audio.className = "aic-voice-audio";
        audio.controls = true;
        audio.preload = "metadata";
        audio.setAttribute("aria-label", "Voice message audio player");
        if (convId && va.token) {
            audio.src = buildVoiceAudioUrl(convId, va.token);
        }

        const errNote = document.createElement("div");
        errNote.className = "aic-voice-playback-error d-none";
        errNote.textContent = "Unable to load audio playback.";

        audio.addEventListener("error", () => {
            errNote.classList.remove("d-none");
        });

        container.appendChild(head);
        container.appendChild(audio);
        container.appendChild(errNote);

        if (va.transcript) {
            const transcriptWrap = document.createElement("div");
            transcriptWrap.className = "aic-voice-transcript";

            if (va.transcript_language) {
                const langBadge = document.createElement("span");
                langBadge.className = "aic-voice-transcript-lang";
                langBadge.textContent = `Transcript (${va.transcript_language})`;
                transcriptWrap.appendChild(langBadge);
            }

            const transcriptBody = document.createElement("p");
            transcriptBody.className = "aic-voice-transcript-text";
            transcriptBody.textContent = va.transcript;
            transcriptWrap.appendChild(transcriptBody);
            container.appendChild(transcriptWrap);
        }

        return container;
    }

    function buildGeneratedImageUrl(convId, token, download = false) {
        const params = new URLSearchParams();
        if (download) params.set("download", "1");
        if (activeShareToken) params.set("share", activeShareToken);
        const query = params.toString();
        return `/chat/api/conversations/${convId}/images/${encodeURIComponent(token)}${query ? `?${query}` : ""}`;
    }

    function createGeneratedImageElement(message) {
        const ia = message.image_attachment;
        const convId = activeConversation?.id || message.conversation_id;

        const card = document.createElement("div");
        card.className = "aic-image-card";

        const img = document.createElement("img");
        img.className = "aic-generated-img";
        img.loading = "lazy";
        img.alt = ia.prompt ? `Generated image: ${ia.prompt}` : "AI generated image";
        if (convId && ia.token) {
            img.src = buildGeneratedImageUrl(convId, ia.token, false);
        }

        const errNote = document.createElement("div");
        errNote.className = "aic-image-error d-none";
        errNote.textContent = "Unable to load generated image.";

        img.addEventListener("error", () => {
            errNote.classList.remove("d-none");
        });

        card.appendChild(img);
        card.appendChild(errNote);

        const captionText = (message.content || ia.prompt || "").trim();
        if (captionText) {
            const caption = document.createElement("div");
            caption.className = "aic-image-caption";
            caption.textContent = captionText;
            card.appendChild(caption);
        }

        const footer = document.createElement("div");
        footer.className = "aic-image-footer";

        const meta = document.createElement("span");
        meta.className = "aic-image-meta";
        meta.innerHTML = '<i class="bi bi-image" aria-hidden="true"></i><span>AI Generated Image</span>';
        footer.appendChild(meta);

        if (convId && ia.token) {
            const ext = ia.mime_type === "image/jpeg" ? "jpg" : ia.mime_type === "image/webp" ? "webp" : "png";
            const saveLink = document.createElement("a");
            saveLink.className = "aic-msg-action-btn aic-image-save-btn";
            saveLink.setAttribute("data-image-action", "save");
            saveLink.setAttribute("aria-label", "Save generated image");
            saveLink.href = buildGeneratedImageUrl(convId, ia.token, true);
            saveLink.download = `ai-circle-image-${ia.token.slice(0, 8)}.${ext}`;
            saveLink.innerHTML = '<i class="bi bi-download" aria-hidden="true"></i><span>Save Image</span>';
            footer.appendChild(saveLink);
        }

        card.appendChild(footer);
        return card;
    }

    function renderBubbleContent(bubble, message, showTranslated) {
        if (!bubble) return;
        if (message?.voice_attachment?.token) {
            bubble.innerHTML = "";
            bubble.classList.remove("aic-md-content", "aic-image-bubble");
            bubble.classList.add("aic-voice-bubble");
            bubble.appendChild(createVoicePlayerElement(message));
            return;
        }

        if (message?.image_attachment?.token) {
            bubble.innerHTML = "";
            bubble.classList.remove("aic-md-content", "aic-voice-bubble");
            bubble.classList.add("aic-image-bubble");
            bubble.appendChild(createGeneratedImageElement(message));
            return;
        }

        bubble.classList.remove("aic-voice-bubble", "aic-image-bubble");
        const textToRender =
            showTranslated && message.translation?.translated_content
                ? message.translation.translated_content
                : message.content;

        bubble.innerHTML = "";
        if (message.role === "user") {
            bubble.classList.remove("aic-md-content");
            bubble.textContent = textToRender;
        } else {
            bubble.classList.add("aic-md-content");
            bubble.appendChild(renderSafeMarkdown(textToRender));
        }
    }

    function syncTranslationFooter(row, message) {
        const stack = row?.querySelector(".aic-msg-stack");
        if (!stack) return;

        stack.querySelector(".aic-translation-meta")?.remove();

        const translation = message?.translation;
        if (!translation?.translated_content || !activeAutoTranslate) {
            return;
        }

        const meta = document.createElement("div");
        meta.className = "aic-translation-meta";

        const label = document.createElement("span");
        const src = translation.source_language || "original";
        const tgt = translation.target_language || activePreferredLanguage;
        label.textContent = row._showingOriginal
            ? `Original (${src})`
            : `Translated from ${src} to ${tgt}`;

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "aic-translation-toggle-btn";
        toggleBtn.textContent = row._showingOriginal ? "Show translation" : "Show original";
        toggleBtn.addEventListener("click", () => {
            row._showingOriginal = !row._showingOriginal;
            const bubble = row.querySelector(".aic-msg-bubble");
            renderBubbleContent(bubble, row._messageData, !row._showingOriginal);
            syncTranslationFooter(row, row._messageData);
        });

        meta.appendChild(label);
        meta.appendChild(toggleBtn);
        stack.appendChild(meta);
    }

    function refreshAllMessageTranslationsDisplay() {
        if (!messagesListEl) return;
        messagesListEl.querySelectorAll(".aic-msg-row[data-message-id]").forEach((row) => {
            const msg = row._messageData;
            if (!msg) return;
            const bubble = row.querySelector(".aic-msg-bubble");
            const showTranslated = Boolean(
                activeAutoTranslate && msg.translation?.translated_content && !row._showingOriginal
            );
            renderBubbleContent(bubble, msg, showTranslated);
            syncTranslationFooter(row, msg);
        });
    }

    function shouldAutoTranslateMessage(message) {
        if (!activeConversation?.is_shared || !activeAutoTranslate || !message?.id) {
            return false;
        }
        if (message.voice_attachment || message.image_attachment) {
            return false;
        }
        if (computeIsOwnMessage(message)) {
            return false;
        }
        if (message.translation?.translated_content) {
            return false;
        }
        return true;
    }

    function enqueueTranslation(message) {
        if (!shouldAutoTranslateMessage(message)) return;
        if (translationQueue.some((item) => item.id === message.id)) return;
        translationQueue.push(message);
        processTranslationQueue();
    }

    async function processTranslationQueue() {
        if (isTranslatingQueue || translationQueue.length === 0) return;
        isTranslatingQueue = true;
        const startGen = translationBatchGen;
        const convId = activeConversation?.id;

        try {
            while (translationQueue.length > 0) {
                if (
                    startGen !== translationBatchGen ||
                    !activeConversation ||
                    activeConversation.id !== convId ||
                    !activeAutoTranslate
                ) {
                    break;
                }

                const msg = translationQueue.shift();
                if (!msg?.id) continue;

                try {
                    const resp = await fetch(
                        `/chat/api/conversations/${convId}/messages/${msg.id}/translate`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                            },
                            body: JSON.stringify({
                                target_language: activePreferredLanguage,
                                share_token: activeShareToken,
                            }),
                        }
                    );
                    if (!resp.ok) {
                        continue;
                    }
                    const data = await resp.json().catch(() => ({}));
                    if (data.fallback) {
                        // Stop remaining batch cleanly on quota/API unavailability; originals stay visible.
                        translationQueue = [];
                        break;
                    }

                    if (
                        data.translation &&
                        startGen === translationBatchGen &&
                        activeConversation?.id === convId
                    ) {
                        msg.translation = data.translation;
                        const row = messagesListEl?.querySelector(`[data-message-id="${msg.id}"]`);
                        if (row) {
                            row._messageData = msg;
                            row._showingOriginal = false;
                            const bubble = row.querySelector(".aic-msg-bubble");
                            renderBubbleContent(bubble, msg, activeAutoTranslate);
                            syncTranslationFooter(row, msg);
                        }
                    }
                } catch (err) {
                    // Fail gracefully: keep original message visible
                    break;
                }
            }
        } finally {
            isTranslatingQueue = false;
        }
    }

    function openInlineEditor(row, message) {
        if (row.querySelector(".aic-edit-form")) return;
        const stack = row.querySelector(".aic-msg-stack");
        const bubble = row.querySelector(".aic-msg-bubble");
        const actions = row.querySelector(".aic-msg-actions");
        if (!stack || !bubble) return;

        bubble.classList.add("d-none");
        if (actions) actions.classList.add("d-none");

        const form = document.createElement("form");
        form.className = "aic-edit-form";

        const textarea = document.createElement("textarea");
        textarea.className = "form-control aic-form-input";
        textarea.rows = 2;
        textarea.value = message.content;

        const btnRow = document.createElement("div");
        btnRow.className = "d-flex justify-content-end gap-2";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "aic-model-btn";
        cancelBtn.textContent = "Cancel";

        const saveBtn = document.createElement("button");
        saveBtn.type = "submit";
        saveBtn.className = "aic-share-trigger-btn";
        saveBtn.textContent = "Save";

        cancelBtn.addEventListener("click", () => {
            form.remove();
            bubble.classList.remove("d-none");
            if (actions) actions.classList.remove("d-none");
        });

        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            const newText = textarea.value.trim();
            if (!newText) {
                showNotice("Edited message cannot be empty.");
                return;
            }
            saveBtn.disabled = true;
            try {
                const resp = await fetch(
                    `/chat/api/conversations/${activeConversation.id}/messages/${message.id}`,
                    {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                            ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                        },
                        body: JSON.stringify({ content: newText }),
                    }
                );
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    showNotice(data.error || "Could not save edit.");
                    saveBtn.disabled = false;
                    return;
                }
                form.remove();
                bubble.classList.remove("d-none");
                if (actions) actions.classList.remove("d-none");
                applyMessageUpdate(data.message);
            } catch (err) {
                showNotice("Network error while updating message.");
                saveBtn.disabled = false;
            }
        });

        btnRow.appendChild(cancelBtn);
        btnRow.appendChild(saveBtn);
        form.appendChild(textarea);
        form.appendChild(btnRow);
        stack.appendChild(form);
        textarea.focus();
    }

    function applyMessageUpdate(updatedMessage) {
        if (!messagesListEl || !updatedMessage) return;
        const row = messagesListEl.querySelector(`[data-message-id="${updatedMessage.id}"]`);
        if (!row) return;

        // Clear any stale translation on edit so original displays immediately while refreshing
        updatedMessage.translation = null;
        row._messageData = updatedMessage;
        row._showingOriginal = false;

        const bubble = row.querySelector(".aic-msg-bubble");
        renderBubbleContent(bubble, updatedMessage, false);
        syncTranslationFooter(row, updatedMessage);

        const metaLine = row.querySelector(".aic-msg-meta-line");
        if (updatedMessage.is_edited && metaLine && !metaLine.querySelector(".aic-msg-edited-tag")) {
            const edited = document.createElement("span");
            edited.className = "aic-msg-edited-tag";
            edited.textContent = "(edited)";
            metaLine.appendChild(edited);
        }

        enqueueTranslation(updatedMessage);
    }

    function createMessageElement(message) {
        const row = document.createElement("div");
        const isUser = message.role === "user";
        row.className = `aic-msg-row ${isUser ? "is-user" : "is-assistant"}`;
        if (message.id) {
            row.setAttribute("data-message-id", String(message.id));
        }
        row._messageData = message;
        row._showingOriginal = false;

        const avatar = document.createElement("span");
        if (!isUser) {
            avatar.className = "aic-msg-avatar";
            avatar.textContent = "AI";
            row.appendChild(avatar);
        }

        const stack = document.createElement("div");
        stack.className = "aic-msg-stack";

        if (isUser && (activeConversation?.is_shared || message.is_edited)) {
            const metaLine = document.createElement("div");
            metaLine.className = "aic-msg-meta-line";

            if (activeConversation?.is_shared && message.sender) {
                const senderName = document.createElement("span");
                senderName.className = "aic-msg-sender-name";
                senderName.textContent = message.sender.display_name || message.sender.username;
                metaLine.appendChild(senderName);
            }

            if (message.is_edited) {
                const edited = document.createElement("span");
                edited.className = "aic-msg-edited-tag";
                edited.textContent = "(edited)";
                metaLine.appendChild(edited);
            }
            stack.appendChild(metaLine);
        }

        const bubble = document.createElement("div");
        bubble.className = "aic-msg-bubble";
        const showTranslated = Boolean(
            activeAutoTranslate && message.translation?.translated_content
        );
        renderBubbleContent(bubble, message, showTranslated);
        stack.appendChild(bubble);

        if (isUser) {
            const actions = document.createElement("div");
            actions.className = "aic-msg-actions";
            actions.appendChild(createCopyActionButton(row));
            actions.appendChild(createBookmarkActionButton(row));
            actions.appendChild(createNoteActionButton(row));

            if (message.id && activeConversation?.can_send !== false && computeCanEdit(message)) {
                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "aic-msg-action-btn";
                editBtn.innerHTML = '<i class="bi bi-pencil"></i><span>Edit</span>';
                editBtn.addEventListener("click", () => {
                    openInlineEditor(row, row._messageData);
                });
                actions.appendChild(editBtn);
            }

            stack.appendChild(actions);
        } else {
            const actions = document.createElement("div");
            actions.className = "aic-msg-actions aic-tts-controls";

            const speakBtn = document.createElement("button");
            speakBtn.type = "button";
            speakBtn.className = "aic-msg-action-btn aic-tts-btn";
            speakBtn.setAttribute("data-tts-action", "speak");
            speakBtn.setAttribute("aria-label", "Read AI reply aloud");
            speakBtn.innerHTML = '<i class="bi bi-volume-up-fill" aria-hidden="true"></i><span>Speak</span>';
            speakBtn.addEventListener("click", () => speakMessageRow(row, row._messageData));

            const stopBtn = document.createElement("button");
            stopBtn.type = "button";
            stopBtn.className = "aic-msg-action-btn aic-tts-stop-btn d-none";
            stopBtn.setAttribute("data-tts-action", "stop");
            stopBtn.setAttribute("aria-label", "Stop reading aloud");
            stopBtn.innerHTML = '<i class="bi bi-stop-fill" aria-hidden="true"></i><span>Stop</span>';
            stopBtn.addEventListener("click", () => {
                stopSpeech();
            });

            const copyBtn = createCopyActionButton(row);
            const saveBtn = createBookmarkActionButton(row);
            const noteBtn = createNoteActionButton(row);

            const statusBadge = document.createElement("span");
            statusBadge.className = "aic-tts-status d-none";
            statusBadge.setAttribute("aria-live", "polite");

            const waveDot = document.createElement("span");
            waveDot.className = "aic-tts-wave";
            waveDot.setAttribute("aria-hidden", "true");

            const statusLabel = document.createElement("span");
            statusLabel.className = "aic-tts-status-text";
            statusLabel.textContent = "Speaking...";

            statusBadge.appendChild(waveDot);
            statusBadge.appendChild(statusLabel);

            actions.appendChild(speakBtn);
            actions.appendChild(stopBtn);
            actions.appendChild(copyBtn);
            actions.appendChild(saveBtn);
            actions.appendChild(noteBtn);
            actions.appendChild(statusBadge);
            stack.appendChild(actions);
        }

        row.appendChild(stack);
        syncTranslationFooter(row, message);

        if (isUser && activeConversation?.is_shared && message.sender) {
            const senderAvatar = document.createElement("span");
            const color = message.sender.avatar_color || "indigo";
            senderAvatar.className = `aic-msg-avatar aic-avatar-${color}`;
            senderAvatar.textContent = message.sender.initials || "U";
            senderAvatar.title = message.sender.display_name || message.sender.username;
            row.appendChild(senderAvatar);
        }

        return row;
    }

    function createLoadingIndicator(labelText = "AI Circle is thinking") {
        const row = document.createElement("div");
        row.className = "aic-msg-row is-assistant";
        row.id = "aicTypingIndicator";

        const avatar = document.createElement("span");
        avatar.className = "aic-msg-avatar";
        avatar.textContent = "AI";

        const bubble = document.createElement("div");
        bubble.className = "aic-typing-bubble";

        const textEl = document.createElement("span");
        textEl.textContent = labelText;

        const dots = document.createElement("span");
        dots.className = "aic-typing-dots";
        dots.setAttribute("aria-hidden", "true");
        dots.innerHTML = "<span></span><span></span><span></span>";

        bubble.appendChild(textEl);
        bubble.appendChild(dots);

        row.appendChild(avatar);
        row.appendChild(bubble);
        return row;
    }

    function createAiErrorElement(errorMessage) {
        const banner = document.createElement("div");
        banner.className = "aic-ai-error-banner";

        const icon = document.createElement("i");
        icon.className = "bi bi-exclamation-triangle-fill";
        icon.setAttribute("aria-hidden", "true");

        const textWrap = document.createElement("div");
        const title = document.createElement("strong");
        title.className = "d-block";
        title.textContent = "Your message was saved, but the AI could not respond.";

        const detail = document.createElement("span");
        detail.textContent = errorMessage;

        textWrap.appendChild(title);
        textWrap.appendChild(detail);
        banner.appendChild(icon);
        banner.appendChild(textWrap);
        return banner;
    }

    function renderEmptyThreadNotice() {
        if (!messagesListEl) return;
        messagesListEl.innerHTML = "";
        const empty = document.createElement("div");
        empty.className = "aic-empty-thread";
        empty.id = "aicEmptyThread";
        empty.textContent = "Conversation ready. Send a message below to start chatting.";
        messagesListEl.appendChild(empty);
    }

    // ----------------------------------------------------------------------
    // Sharing UI, Participants & Access State
    // ----------------------------------------------------------------------
    function renderParticipants(conversation) {
        const participants = conversation?.participants || [];

        if (participantsStripEl) {
            participantsStripEl.innerHTML = "";
            if (participants.length > 1 || conversation?.share_enabled) {
                participants.slice(0, 5).forEach((p) => {
                    const badge = document.createElement("span");
                    const color = p.avatar_color || "purple";
                    badge.className = `aic-mini-avatar aic-avatar-${color}`;
                    badge.textContent = p.initials || "U";
                    badge.title = `${p.display_name} (@${p.username}) • ${p.role}`;
                    participantsStripEl.appendChild(badge);
                });
            }
        }

        if (participantsModalListEl) {
            participantsModalListEl.innerHTML = "";
            if (participants.length === 0) {
                const emptyLi = document.createElement("li");
                emptyLi.className = "text-muted-custom py-1";
                emptyLi.textContent = "Only you have access right now.";
                participantsModalListEl.appendChild(emptyLi);
                return;
            }

            participants.forEach((p) => {
                const li = document.createElement("li");
                li.className = "aic-participant-row";

                const info = document.createElement("div");
                info.className = "aic-participant-info";

                const av = document.createElement("span");
                av.className = `aic-mini-avatar aic-avatar-${p.avatar_color || "purple"}`;
                av.textContent = p.initials || "U";

                const text = document.createElement("div");
                const name = document.createElement("div");
                name.className = "small fw-semibold";
                name.textContent = p.display_name || p.username;
                const sub = document.createElement("div");
                sub.className = "text-muted-custom";
                sub.textContent = `@${p.username} • ${p.role === "owner" ? "Owner" : "Collaborator"}`;

                text.appendChild(name);
                text.appendChild(sub);
                info.appendChild(av);
                info.appendChild(text);
                li.appendChild(info);

                if (conversation.can_manage_share && p.role !== "owner" && p.public_id) {
                    const revokeBtn = document.createElement("button");
                    revokeBtn.type = "button";
                    revokeBtn.className = "aic-revoke-btn py-1 px-2";
                    revokeBtn.style.fontSize = "0.74rem";
                    revokeBtn.textContent = "Revoke";
                    revokeBtn.addEventListener("click", async () => {
                        try {
                            const resp = await fetch(
                                `/chat/api/conversations/${conversation.id}/participants/${p.public_id}/revoke`,
                                { method: "POST" }
                            );
                            const data = await resp.json().catch(() => ({}));
                            if (!resp.ok) {
                                showNotice(data.error || "Could not revoke participant.");
                                return;
                            }
                            activeConversation = { ...activeConversation, ...data.conversation };
                            syncSharingUI(activeConversation);
                            showNotice(`Access revoked for ${p.display_name}.`);
                        } catch (err) {
                            showNotice("Network error while revoking access.");
                        }
                    });
                    li.appendChild(revokeBtn);
                }

                participantsModalListEl.appendChild(li);
            });
        }
    }

    function syncSharingUI(conversation) {
        if (!conversation) return;

        // Header share badge
        if (shareStateBadgeEl) {
            if (conversation.share_enabled) {
                shareStateBadgeEl.classList.remove("d-none");
                const isReadOnly = conversation.share_mode === "read_only";
                shareStateBadgeEl.classList.toggle("is-readonly", isReadOnly);
                shareStateBadgeEl.textContent = isReadOnly ? "Read-Only" : "Collaborative";
            } else {
                shareStateBadgeEl.classList.add("d-none");
            }
        }

        // Share button visibility: owner or guest owner (who gets prompted to sign in)
        const showShareTrigger =
            conversation.access_role === "owner" || conversation.access_role === "guest_owner";
        if (openShareBtn) {
            openShareBtn.classList.toggle("d-none", !showShareTrigger);
        }

        // Read-only composer lock
        const isReadOnlyViewer = !conversation.can_send;
        if (readOnlyBannerEl) {
            readOnlyBannerEl.classList.toggle("d-none", !isReadOnlyViewer);
        }
        if (composerWrap) {
            composerWrap.classList.toggle("d-none", isReadOnlyViewer);
        }
        if (imageModeBtn) {
            imageModeBtn.disabled = isReadOnlyViewer;
            imageModeBtn.classList.toggle("d-none", isReadOnlyViewer);
        }
        if (voiceRecordBtn) {
            voiceRecordBtn.disabled = isReadOnlyViewer;
            voiceRecordBtn.classList.toggle("d-none", isReadOnlyViewer);
        }
        if (isReadOnlyViewer) {
            setImageMode(false);
            cancelVoiceRecording(true);
        }

        // Share Modal state
        const needsAuthToShare = !currentUserProfile;
        if (shareAuthPromptEl) {
            shareAuthPromptEl.classList.toggle("d-none", !needsAuthToShare);
        }
        if (shareControlsEl) {
            shareControlsEl.classList.toggle("d-none", needsAuthToShare);
        }

        if (!needsAuthToShare && conversation.can_manage_share) {
            const activeMode = conversation.share_mode || "collaborative";
            const radio = document.querySelector(`input[name="aicShareMode"][value="${activeMode}"]`);
            if (radio) radio.checked = true;

            if (conversation.share_enabled && conversation.share_token) {
                const shareUrl = `${window.location.origin}/share/${conversation.share_token}`;
                if (shareLinkInput) shareLinkInput.value = shareUrl;
                if (shareLinkBox) shareLinkBox.classList.remove("d-none");
                if (revokeShareBtn) revokeShareBtn.classList.remove("d-none");
                if (generateShareLabel) generateShareLabel.textContent = "Update Mode";
            } else {
                if (shareLinkBox) shareLinkBox.classList.add("d-none");
                if (revokeShareBtn) revokeShareBtn.classList.add("d-none");
                if (generateShareLabel) generateShareLabel.textContent = "Generate Share Link";
            }
        }

        renderParticipants(conversation);
    }

    // ----------------------------------------------------------------------
    // Sidebar Organization (Pin, Favorites, Folders, Rename) & Global Search
    // ----------------------------------------------------------------------
    function showOrgModal(modalEl) {
        if (!modalEl) return;
        if (window.bootstrap && window.bootstrap.Modal) {
            window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
            return;
        }
        modalEl.classList.add("show");
        modalEl.setAttribute("aria-hidden", "false");
    }

    function hideOrgModal(modalEl) {
        if (!modalEl) return;
        if (window.bootstrap && window.bootstrap.Modal) {
            const inst = window.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
            return;
        }
        modalEl.classList.remove("show");
        modalEl.setAttribute("aria-hidden", "true");
    }

    function setSidebarActiveChat(conversationId) {
        if (homeLinkEl) {
            homeLinkEl.classList.toggle("is-active", !conversationId);
        }
        document.querySelectorAll("[data-recent-chat-link]").forEach((link) => {
            const linkId = Number(link.getAttribute("data-chat-id"));
            link.classList.toggle("is-active", Boolean(conversationId) && linkId === Number(conversationId));
        });
    }

    function buildHighlightedFragment(text, query) {
        const frag = document.createDocumentFragment();
        const rawText = String(text || "");
        const cleanQ = String(query || "").trim();
        if (!cleanQ) {
            frag.appendChild(document.createTextNode(rawText));
            return frag;
        }
        const lowerText = rawText.toLowerCase();
        const lowerQ = cleanQ.toLowerCase();
        let cursor = 0;
        let matchIdx = lowerText.indexOf(lowerQ, cursor);
        while (matchIdx !== -1) {
            if (matchIdx > cursor) {
                frag.appendChild(document.createTextNode(rawText.slice(cursor, matchIdx)));
            }
            const mark = document.createElement("mark");
            mark.className = "aic-search-mark";
            mark.textContent = rawText.slice(matchIdx, matchIdx + cleanQ.length);
            frag.appendChild(mark);
            cursor = matchIdx + cleanQ.length;
            matchIdx = lowerText.indexOf(lowerQ, cursor);
        }
        if (cursor < rawText.length) {
            frag.appendChild(document.createTextNode(rawText.slice(cursor)));
        }
        return frag;
    }

    function highlightTargetMessage(messageId) {
        if (!messageId || !messagesListEl) return;
        const target = messagesListEl.querySelector(`.aic-msg-row[data-message-id="${messageId}"]`);
        if (!target) return;
        messagesListEl.querySelectorAll(".aic-msg-row.is-search-highlighted").forEach((el) => {
            el.classList.remove("is-search-highlighted");
        });
        target.classList.add("is-search-highlighted");
        if (typeof target.scrollIntoView === "function") {
            target.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (highlightTimerId) {
            window.clearTimeout(highlightTimerId);
        }
        highlightTimerId = window.setTimeout(() => {
            target.classList.remove("is-search-highlighted");
            highlightTimerId = null;
        }, 2500);
    }

    function syncHeaderOrgUI(conversation) {
        if (headerPinBtnEl) {
            const pinned = Boolean(conversation?.is_pinned);
            headerPinBtnEl.classList.toggle("is-active", pinned);
            headerPinBtnEl.setAttribute("aria-pressed", pinned ? "true" : "false");
            headerPinBtnEl.title = pinned ? "Unpin conversation" : "Pin conversation";
            const pinIcon = headerPinBtnEl.querySelector("i");
            if (pinIcon) pinIcon.className = pinned ? "bi bi-pin-angle-fill" : "bi bi-pin-angle";
        }
        if (headerFavoriteBtnEl) {
            const fav = Boolean(conversation?.is_favorite);
            headerFavoriteBtnEl.classList.toggle("is-fav-active", fav);
            headerFavoriteBtnEl.setAttribute("aria-pressed", fav ? "true" : "false");
            headerFavoriteBtnEl.title = fav ? "Remove from Favorites" : "Add to Favorites";
            const favIcon = headerFavoriteBtnEl.querySelector("i");
            if (favIcon) favIcon.className = fav ? "bi bi-star-fill" : "bi bi-star";
        }
        if (headerArchiveBtnEl) {
            const arch = Boolean(conversation?.is_archived);
            headerArchiveBtnEl.classList.toggle("is-active", arch);
            headerArchiveBtnEl.setAttribute("aria-pressed", arch ? "true" : "false");
            headerArchiveBtnEl.title = arch ? "Restore to All Chats" : "Archive conversation";
            const archIcon = headerArchiveBtnEl.querySelector("i");
            if (archIcon) archIcon.className = arch ? "bi bi-archive-fill" : "bi bi-archive";
        }
        if (headerTrashBtnEl) {
            const trashed = Boolean(conversation?.is_trashed);
            headerTrashBtnEl.classList.toggle("is-active", trashed);
            headerTrashBtnEl.setAttribute("aria-pressed", trashed ? "true" : "false");
            headerTrashBtnEl.title = trashed ? "Restore conversation" : "Move to Trash";
            const trashIcon = headerTrashBtnEl.querySelector("i");
            if (trashIcon) trashIcon.className = trashed ? "bi bi-trash-fill" : "bi bi-trash";
        }
        if (headerRenameBtnEl) {
            headerRenameBtnEl.classList.toggle("d-none", !Boolean(conversation?.can_rename));
        }

        const hasInstructions = Boolean(
            conversation?.has_system_instructions ||
            (conversation?.system_instructions && String(conversation.system_instructions).trim())
        );
        if (headerInstructionsDotEl) {
            headerInstructionsDotEl.classList.toggle("d-none", !hasInstructions);
        }
        if (instructionsActiveBadgeEl) {
            instructionsActiveBadgeEl.classList.toggle("d-none", !hasInstructions);
        }

        const isArchived = Boolean(conversation?.is_archived);
        const isTrashed = Boolean(conversation?.is_trashed);
        if (archivedBannerEl) {
            archivedBannerEl.classList.toggle("d-none", !isArchived || isTrashed);
        }
        if (trashBannerEl) {
            trashBannerEl.classList.toggle("d-none", !isTrashed);
        }
    }

    function createSidebarChatRow(chat) {
        const li = document.createElement("li");
        li.className = "aic-recent-row";
        li.setAttribute("data-recent-item-id", String(chat.id));
        if (chat.is_trashed) {
            li.classList.add("is-trashed");
        } else if (chat.is_archived) {
            li.classList.add("is-archived");
        }

        const link = document.createElement("a");
        link.href = `/chat/${chat.id}`;
        link.className = "aic-nav-item aic-recent-item";
        link.setAttribute("data-recent-chat-link", "");
        link.setAttribute("data-chat-id", String(chat.id));
        if (activeConversation && Number(activeConversation.id) === Number(chat.id)) {
            link.classList.add("is-active");
        }

        const badge = document.createElement("span");
        if (chat.is_trashed) {
            badge.className = "aic-ai-badge aic-ai-badge-trashed";
            badge.title = "Trashed";
            const trashI = document.createElement("i");
            trashI.className = "bi bi-trash";
            trashI.setAttribute("aria-hidden", "true");
            badge.appendChild(trashI);
        } else if (chat.is_archived) {
            badge.className = "aic-ai-badge aic-ai-badge-archived";
            badge.title = "Archived";
            const archI = document.createElement("i");
            archI.className = "bi bi-archive";
            archI.setAttribute("aria-hidden", "true");
            badge.appendChild(archI);
        } else if (chat.is_pinned) {
            badge.className = "aic-ai-badge aic-ai-badge-pinned";
            badge.title = "Pinned";
            const pinI = document.createElement("i");
            pinI.className = "bi bi-pin-angle-fill";
            pinI.setAttribute("aria-hidden", "true");
            badge.appendChild(pinI);
        } else {
            badge.className = "aic-ai-badge";
            badge.textContent = "AI";
        }

        const label = document.createElement("span");
        label.className = "aic-nav-label";
        label.textContent = chat.title || "New Chat";

        link.appendChild(badge);
        link.appendChild(label);

        if (chat.is_favorite) {
            const favIcon = document.createElement("i");
            favIcon.className = "bi bi-star-fill aic-chat-fav-icon";
            favIcon.setAttribute("aria-label", "Favorited");
            link.appendChild(favIcon);
        }

        const meta = document.createElement("span");
        meta.className = "aic-nav-meta";
        meta.textContent = chat.last_activity || "Now";
        link.appendChild(meta);

        const menuBtn = document.createElement("button");
        menuBtn.type = "button";
        menuBtn.className = "aic-conv-menu-trigger";
        menuBtn.setAttribute("data-conv-menu-trigger", String(chat.id));
        menuBtn.setAttribute("aria-label", "Conversation options");
        menuBtn.title = "Conversation options";
        const dotsI = document.createElement("i");
        dotsI.className = "bi bi-three-dots";
        dotsI.setAttribute("aria-hidden", "true");
        menuBtn.appendChild(dotsI);

        li.appendChild(link);
        li.appendChild(menuBtn);
        return li;
    }

    function renderSidebarFolders() {
        if (!sidebarFoldersListEl) return;
        sidebarFoldersListEl.innerHTML = "";

        const makeStaticPill = (val, iconClass, labelText) => {
            const btn = document.createElement("button");
            btn.type = "button";
            const isActive = sidebarFolderFilter === val;
            btn.className = `aic-folder-pill${isActive ? " is-active" : ""}`;
            btn.setAttribute("data-folder-filter", val);
            btn.setAttribute("aria-pressed", isActive ? "true" : "false");
            const icon = document.createElement("i");
            icon.className = iconClass;
            icon.setAttribute("aria-hidden", "true");
            const span = document.createElement("span");
            span.textContent = labelText;
            btn.appendChild(icon);
            btn.appendChild(span);
            return btn;
        };

        sidebarFoldersListEl.appendChild(makeStaticPill("", "bi bi-collection", "All"));
        sidebarFoldersListEl.appendChild(makeStaticPill("__unfiled__", "bi bi-inbox", "No Folder"));

        sidebarFolders.forEach((folder) => {
            const chip = document.createElement("div");
            const isActive = sidebarFolderFilter === folder.id;
            chip.className = `aic-folder-chip${isActive ? " is-active" : ""}`;
            chip.setAttribute("data-folder-id", folder.id);
            chip.setAttribute("role", "listitem");

            const pillBtn = document.createElement("button");
            pillBtn.type = "button";
            pillBtn.className = `aic-folder-pill${isActive ? " is-active" : ""}`;
            pillBtn.setAttribute("data-folder-filter", folder.id);
            pillBtn.setAttribute("aria-pressed", isActive ? "true" : "false");

            const folderIcon = document.createElement("i");
            folderIcon.className = "bi bi-folder";
            folderIcon.setAttribute("aria-hidden", "true");

            const nameSpan = document.createElement("span");
            nameSpan.className = "aic-folder-pill-name";
            nameSpan.textContent = folder.name;

            const cntSpan = document.createElement("span");
            cntSpan.className = "aic-folder-count";
            cntSpan.textContent = String(folder.conversation_count ?? 0);

            pillBtn.appendChild(folderIcon);
            pillBtn.appendChild(nameSpan);
            pillBtn.appendChild(cntSpan);

            const renameBtn = document.createElement("button");
            renameBtn.type = "button";
            renameBtn.className = "aic-folder-chip-action";
            renameBtn.setAttribute("data-folder-rename", folder.id);
            renameBtn.setAttribute("aria-label", `Rename folder ${folder.name}`);
            renameBtn.title = "Rename folder";
            const rIcon = document.createElement("i");
            rIcon.className = "bi bi-pencil";
            rIcon.setAttribute("aria-hidden", "true");
            renameBtn.appendChild(rIcon);

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "aic-folder-chip-action";
            delBtn.setAttribute("data-folder-delete", folder.id);
            delBtn.setAttribute("aria-label", `Delete folder ${folder.name}`);
            delBtn.title = "Delete folder";
            const dIcon = document.createElement("i");
            dIcon.className = "bi bi-trash";
            dIcon.setAttribute("aria-hidden", "true");
            delBtn.appendChild(dIcon);

            chip.appendChild(pillBtn);
            chip.appendChild(renameBtn);
            chip.appendChild(delBtn);
            sidebarFoldersListEl.appendChild(chip);
        });
    }

    function renderSidebarConversations() {
        if (!recentChatsListEl) return;

        if (chatFilterAllBtnEl) {
            chatFilterAllBtnEl.classList.toggle("is-active", sidebarStatusFilter === "active" && !sidebarFavoritesOnly);
            chatFilterAllBtnEl.setAttribute("aria-pressed", sidebarStatusFilter === "active" && !sidebarFavoritesOnly ? "true" : "false");
        }
        if (chatFilterFavoritesBtnEl) {
            chatFilterFavoritesBtnEl.classList.toggle("is-active", sidebarFavoritesOnly);
            chatFilterFavoritesBtnEl.setAttribute("aria-pressed", sidebarFavoritesOnly ? "true" : "false");
        }
        if (chatFilterArchivedBtnEl) {
            chatFilterArchivedBtnEl.classList.toggle("is-active", sidebarStatusFilter === "archived");
            chatFilterArchivedBtnEl.setAttribute("aria-pressed", sidebarStatusFilter === "archived" ? "true" : "false");
        }
        if (chatFilterTrashBtnEl) {
            chatFilterTrashBtnEl.classList.toggle("is-active", sidebarStatusFilter === "trash");
            chatFilterTrashBtnEl.setAttribute("aria-pressed", sidebarStatusFilter === "trash" ? "true" : "false");
        }

        let visible = sidebarConversations.slice();
        if (sidebarStatusFilter === "archived") {
            visible = visible.filter((c) => Boolean(c.is_archived) && !Boolean(c.is_trashed));
        } else if (sidebarStatusFilter === "trash") {
            visible = visible.filter((c) => Boolean(c.is_trashed));
        } else {
            visible = visible.filter((c) => !Boolean(c.is_archived) && !Boolean(c.is_trashed));
        }

        if (sidebarFavoritesOnly) {
            visible = visible.filter((c) => Boolean(c.is_favorite));
        }
        if (sidebarFolderFilter === "__unfiled__") {
            visible = visible.filter((c) => !c.folder_id);
        } else if (sidebarFolderFilter) {
            visible = visible.filter((c) => c.folder_id === sidebarFolderFilter);
        }

        const sortByTimeDesc = (a, b, field) => {
            const av = a[field] || a.updated_at || "";
            const bv = b[field] || b.updated_at || "";
            if (bv !== av) return bv > av ? 1 : -1;
            return Number(b.id) - Number(a.id);
        };

        const pinned = visible
            .filter((c) => Boolean(c.is_pinned))
            .sort((a, b) => sortByTimeDesc(a, b, "pinned_at"));
        const regular = visible
            .filter((c) => !Boolean(c.is_pinned))
            .sort((a, b) => sortByTimeDesc(a, b, "updated_at"));

        if (pinnedChatsListEl) {
            pinnedChatsListEl.innerHTML = "";
            pinned.forEach((c) => pinnedChatsListEl.appendChild(createSidebarChatRow(c)));
        }
        if (pinnedChatsSectionEl) {
            pinnedChatsSectionEl.classList.toggle("d-none", pinned.length === 0);
        }

        recentChatsListEl.innerHTML = "";
        regular.forEach((c) => recentChatsListEl.appendChild(createSidebarChatRow(c)));

        if (emptyRecentEl) {
            const hasAnyVisible = pinned.length + regular.length > 0;
            emptyRecentEl.classList.toggle("d-none", hasAnyVisible);
            if (!hasAnyVisible && emptyRecentTextEl) {
                if (sidebarFavoritesOnly) {
                    emptyRecentTextEl.textContent = "No favorite conversations yet";
                } else if (sidebarStatusFilter === "archived") {
                    emptyRecentTextEl.textContent = "No archived conversations";
                } else if (sidebarStatusFilter === "trash") {
                    emptyRecentTextEl.textContent = "Trash is empty";
                } else if (sidebarFolderFilter === "__unfiled__") {
                    emptyRecentTextEl.textContent = "No conversations without a folder";
                } else if (sidebarFolderFilter) {
                    emptyRecentTextEl.textContent = "No conversations in this folder yet";
                } else {
                    emptyRecentTextEl.textContent = "No recent conversations yet";
                }
            }
        }

        setSidebarActiveChat(activeConversation?.id || null);
    }

    async function refreshSidebarData() {
        const url = `/chat/api/conversations?status=${encodeURIComponent(sidebarStatusFilter)}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data.conversations)) {
            sidebarConversations = data.conversations;
        }
        if (Array.isArray(data.folders)) {
            sidebarFolders = data.folders;
        }
        renderSidebarFolders();
        renderSidebarConversations();
    }

    function upsertRecentChatItem(conversation) {
        if (!recentChatsListEl || !conversation) return;
        if (conversation.access_role === "read_only" && activeShareToken) {
            return; // Anonymous read-only visitors don't pollute their private sidebar
        }
        const idx = sidebarConversations.findIndex((c) => Number(c.id) === Number(conversation.id));
        if (idx >= 0) {
            sidebarConversations[idx] = {
                ...sidebarConversations[idx],
                ...conversation,
                last_activity: conversation.last_activity || sidebarConversations[idx].last_activity || "Now",
            };
        } else {
            sidebarConversations.unshift({
                ...conversation,
                last_activity: conversation.last_activity || "Now",
            });
        }
        renderSidebarConversations();
    }

    function closeConvContextMenu() {
        activeContextConvId = null;
        if (convContextMenuEl) {
            convContextMenuEl.classList.add("d-none");
        }
    }

    function openConvContextMenu(convId, triggerEl) {
        if (!convContextMenuEl) return;
        const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
            || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
        if (!conv) return;

        activeContextConvId = Number(conv.id);
        const pinLabel = convContextMenuEl.querySelector("[data-conv-pin-label]");
        const favLabel = convContextMenuEl.querySelector("[data-conv-fav-label]");
        const archBtn = convContextMenuEl.querySelector('[data-conv-action="archive"]');
        const archLabel = convContextMenuEl.querySelector("[data-conv-archive-label]");
        const trashLabel = convContextMenuEl.querySelector("[data-conv-trash-label]");
        const permDelBtn = convContextMenuEl.querySelector('[data-conv-action="delete-permanent"]');
        const renameBtn = convContextMenuEl.querySelector('[data-conv-action="rename"]');
        const moveFolderBtn = convContextMenuEl.querySelector('[data-conv-action="move-folder"]');

        if (pinLabel) pinLabel.textContent = conv.is_pinned ? "Unpin conversation" : "Pin conversation";
        if (favLabel) favLabel.textContent = conv.is_favorite ? "Remove from Favorites" : "Add to Favorites";
        if (renameBtn) renameBtn.classList.toggle("d-none", !Boolean(conv.can_rename));

        if (archBtn) {
            archBtn.classList.toggle("d-none", Boolean(conv.is_trashed));
        }
        if (archLabel) {
            archLabel.textContent = conv.is_archived ? "Restore to All Chats" : "Archive conversation";
        }
        if (trashLabel) {
            trashLabel.textContent = conv.is_trashed ? "Restore conversation" : "Move to Trash";
        }
        if (permDelBtn) {
            permDelBtn.classList.toggle("d-none", !Boolean(conv.is_trashed));
        }
        if (moveFolderBtn) {
            moveFolderBtn.classList.toggle("d-none", Boolean(conv.is_trashed));
        }

        convContextMenuEl.classList.remove("d-none");
        if (triggerEl && typeof triggerEl.getBoundingClientRect === "function") {
            const rect = triggerEl.getBoundingClientRect();
            const top = Math.min((window.innerHeight || 720) - 180, Math.max(8, rect.bottom + 4));
            const left = Math.min((window.innerWidth || 1024) - 210, Math.max(8, rect.left - 140));
            convContextMenuEl.style.top = `${top}px`;
            convContextMenuEl.style.left = `${left}px`;
        }
    }

    async function updateConversationPreference(convId, updates) {
        const res = await fetch(`/chat/api/conversations/${convId}/preferences`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
            },
            body: JSON.stringify({
                ...updates,
                ...(activeShareToken ? { share_token: activeShareToken } : {}),
            }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showNotice(data.error || "Could not update conversation preference.");
            return null;
        }
        const updated = data.conversation;
        if (updated) {
            if (activeConversation && Number(activeConversation.id) === Number(updated.id)) {
                activeConversation = { ...activeConversation, ...updated };
                syncHeaderOrgUI(activeConversation);
            }
            upsertRecentChatItem(updated);
        }
        return updated;
    }

    async function archiveConversation(convId, archived) {
        const res = await fetch(`/chat/api/conversations/${convId}/archive`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
            },
            body: JSON.stringify({
                archived: Boolean(archived),
                ...(activeShareToken ? { share_token: activeShareToken } : {}),
            }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showNotice(data.error || "Could not update archive status.");
            return null;
        }
        const updated = data.conversation;
        if (updated) {
            if (activeConversation && Number(activeConversation.id) === Number(updated.id)) {
                activeConversation = { ...activeConversation, ...updated };
                syncHeaderOrgUI(activeConversation);
            }
            upsertRecentChatItem(updated);
            await refreshSidebarData();
        }
        showNotice(archived ? "Conversation archived." : "Conversation restored to All Chats.");
        return updated;
    }

    async function trashConversation(convId, trashed) {
        const res = await fetch(`/chat/api/conversations/${convId}/trash`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
            },
            body: JSON.stringify({
                trashed: Boolean(trashed),
                ...(activeShareToken ? { share_token: activeShareToken } : {}),
            }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showNotice(data.error || "Could not update trash status.");
            return null;
        }
        const updated = data.conversation;
        if (updated) {
            if (activeConversation && Number(activeConversation.id) === Number(updated.id)) {
                activeConversation = { ...activeConversation, ...updated };
                syncHeaderOrgUI(activeConversation);
            }
            upsertRecentChatItem(updated);
            await refreshSidebarData();
        }
        showNotice(trashed ? "Conversation moved to Trash." : "Conversation restored.");
        return updated;
    }

    function openPermanentDeleteModal(convId) {
        const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
            || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
        if (!conv) return;
        pendingPermanentDeleteConvId = Number(conv.id);
        if (permanentDeleteConvTitleEl) {
            permanentDeleteConvTitleEl.textContent = conv.title || "Untitled Chat";
        }
        if (permanentDeleteErrorEl) {
            permanentDeleteErrorEl.textContent = "";
            permanentDeleteErrorEl.classList.add("d-none");
        }
        showOrgModal(permanentDeleteModalEl);
    }

    async function permanentlyDeleteConversation(convId) {
        try {
            const res = await fetch(`/chat/api/conversations/${convId}`, {
                method: "DELETE",
                headers: {
                    ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                },
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (permanentDeleteErrorEl) {
                    permanentDeleteErrorEl.textContent = data.error || "Could not delete conversation.";
                    permanentDeleteErrorEl.classList.remove("d-none");
                }
                return;
            }
            sidebarConversations = sidebarConversations.filter((c) => Number(c.id) !== Number(convId));
            if (activeConversation && Number(activeConversation.id) === Number(convId)) {
                activeConversation = null;
                window.location.href = "/";
                return;
            }
            renderSidebarConversations();
            hideOrgModal(permanentDeleteModalEl);
            showNotice("Conversation permanently deleted.");
        } catch (err) {
            if (permanentDeleteErrorEl) {
                permanentDeleteErrorEl.textContent = err?.message || "Could not delete conversation.";
                permanentDeleteErrorEl.classList.remove("d-none");
            }
        }
    }

    function openRenameConversationModal(convId) {
        const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
            || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
        if (!conv || !conv.can_rename) {
            showNotice("You do not have permission to rename this conversation.");
            return;
        }
        pendingRenameConvId = Number(conv.id);
        if (renameConvInputEl) renameConvInputEl.value = conv.title || "";
        if (renameConvErrorEl) {
            renameConvErrorEl.textContent = "";
            renameConvErrorEl.classList.add("d-none");
        }
        showOrgModal(renameConvModalEl);
        renameConvInputEl?.focus();
    }

    function openFolderModal(mode, folderId = null) {
        pendingFolderModalMode = mode;
        pendingFolderTargetId = folderId;
        const folder = folderId ? sidebarFolders.find((f) => f.id === folderId) : null;
        if (folderModalTitleEl) {
            folderModalTitleEl.textContent = mode === "rename" ? "Rename Folder" : "New Folder";
        }
        if (folderNameInputEl) {
            folderNameInputEl.value = folder ? folder.name : "";
        }
        if (folderErrorEl) {
            folderErrorEl.textContent = "";
            folderErrorEl.classList.add("d-none");
        }
        showOrgModal(folderModalEl);
        folderNameInputEl?.focus();
    }

    function openDeleteFolderModal(folderId) {
        const folder = sidebarFolders.find((f) => f.id === folderId);
        if (!folder) return;
        pendingDeleteFolderId = folder.id;
        if (deleteFolderNameTextEl) deleteFolderNameTextEl.textContent = folder.name;
        if (deleteFolderErrorEl) {
            deleteFolderErrorEl.textContent = "";
            deleteFolderErrorEl.classList.add("d-none");
        }
        showOrgModal(deleteFolderModalEl);
    }

    function openMoveToFolderModal(convId) {
        const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
            || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
        if (!conv || !moveFolderOptionsListEl) return;
        pendingMoveConvId = Number(conv.id);
        if (moveFolderConvLabelEl) {
            moveFolderConvLabelEl.textContent = `Choose a folder for "${conv.title || "New Chat"}":`;
        }
        if (moveFolderErrorEl) {
            moveFolderErrorEl.textContent = "";
            moveFolderErrorEl.classList.add("d-none");
        }
        moveFolderOptionsListEl.innerHTML = "";

        const makeOpt = (folderId, labelText, isCurrent) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `aic-move-folder-option${isCurrent ? " is-active" : ""}`;
            btn.setAttribute("data-move-target-folder", folderId || "");
            const span = document.createElement("span");
            span.textContent = labelText;
            btn.appendChild(span);
            if (isCurrent) {
                const check = document.createElement("i");
                check.className = "bi bi-check2";
                check.setAttribute("aria-hidden", "true");
                btn.appendChild(check);
            }
            return btn;
        };

        moveFolderOptionsListEl.appendChild(
            makeOpt("", "No Folder (Remove from folder)", !conv.folder_id)
        );
        sidebarFolders.forEach((folder) => {
            moveFolderOptionsListEl.appendChild(
                makeOpt(folder.id, folder.name, conv.folder_id === folder.id)
            );
        });
        showOrgModal(moveFolderModalEl);
    }

    function openExportConversationModal(convId) {
        const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
            || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
        if (!conv) return;
        pendingExportConvId = Number(conv.id);
        if (exportConvTitleLabelEl) {
            exportConvTitleLabelEl.textContent = conv.title || "Untitled Conversation";
        }
        if (exportConvStatusEl) exportConvStatusEl.classList.add("d-none");
        if (exportConvErrorEl) {
            exportConvErrorEl.textContent = "";
            exportConvErrorEl.classList.add("d-none");
        }
        showOrgModal(exportConvModalEl);
    }

    async function exportConversationFile(convId, format) {
        const fmt = format === "txt" ? "txt" : "md";
        if (exportConvStatusEl) exportConvStatusEl.classList.remove("d-none");
        if (exportConvErrorEl) {
            exportConvErrorEl.textContent = "";
            exportConvErrorEl.classList.add("d-none");
        }
        const params = new URLSearchParams({ format: fmt });
        if (activeShareToken) {
            params.set("share", activeShareToken);
        }
        try {
            const res = await fetch(`/chat/api/conversations/${convId}/export?${params.toString()}`, {
                headers: activeShareToken ? { "X-Share-Token": activeShareToken } : {},
            });
            if (!res.ok) {
                const errJson = await res.json().catch(() => ({}));
                throw new Error(errJson.error || "Could not export conversation.");
            }
            const disp = res.headers?.get?.("Content-Disposition") || "";
            const nameMatch = disp.match(/filename="([^"]+)"/i);
            const filename = nameMatch ? nameMatch[1] : `conversation.${fmt}`;

            const blob = typeof res.blob === "function"
                ? await res.blob()
                : new Blob([await res.text()], {
                    type: fmt === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8",
                });

            if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
                const objUrl = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = objUrl;
                anchor.download = filename;
                document.body?.appendChild(anchor);
                anchor.click?.();
                anchor.remove?.();
                window.setTimeout(() => URL.revokeObjectURL(objUrl), 500);
            }
            hideOrgModal(exportConvModalEl);
            showNotice(`Exported ${filename}`);
        } catch (err) {
            if (exportConvErrorEl) {
                exportConvErrorEl.textContent = err?.message || "Could not export conversation.";
                exportConvErrorEl.classList.remove("d-none");
            }
        } finally {
            if (exportConvStatusEl) exportConvStatusEl.classList.add("d-none");
        }
    }

    async function openInstructionsModal(convId) {
        const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
            || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
        if (!conv) return;

        pendingInstructionsConvId = Number(conv.id);
        if (instructionsConvTitleEl) {
            instructionsConvTitleEl.textContent = `Conversation: "${conv.title || "New Chat"}"`;
        }
        if (instructionsErrorEl) {
            instructionsErrorEl.textContent = "";
            instructionsErrorEl.classList.add("d-none");
        }

        try {
            const res = await fetch(`/chat/api/conversations/${pendingInstructionsConvId}/instructions`, {
                headers: {
                    ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                },
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                const instructions = data.instructions || "";
                originalInstructionsText = instructions;
                if (instructionsTextEl) {
                    instructionsTextEl.value = instructions;
                    instructionsTextEl.readOnly = !data.can_manage;
                }
                const count = instructions.length;
                if (instructionsCharCountEl) {
                    instructionsCharCountEl.textContent = `${count} / 2000`;
                }

                const canManage = Boolean(data.can_manage);
                if (instructionsCollabNoticeEl) {
                    instructionsCollabNoticeEl.classList.toggle("d-none", canManage);
                }
                if (instructionsPresetsWrapEl) {
                    instructionsPresetsWrapEl.classList.toggle("d-none", !canManage);
                }
                if (saveInstructionsBtnEl) {
                    saveInstructionsBtnEl.classList.toggle("d-none", !canManage);
                }
                if (clearInstructionsBtnEl) {
                    clearInstructionsBtnEl.classList.toggle("d-none", !canManage || !instructions);
                }
                if (resetInstructionsBtnEl) {
                    resetInstructionsBtnEl.classList.toggle("d-none", !canManage);
                }

                const presetBtns = instructionsPresetsListEl?.querySelectorAll(".aic-preset-btn") || [];
                presetBtns.forEach((btn) => {
                    const pKey = btn.getAttribute("data-preset");
                    const pText = AI_PRESETS[pKey] || (data.presets && data.presets[pKey]?.instructions);
                    btn.classList.toggle("is-active", Boolean(pText && pText.trim() === instructions.trim()));
                });
            } else {
                if (instructionsErrorEl) {
                    instructionsErrorEl.textContent = data.error || "Could not load instructions.";
                    instructionsErrorEl.classList.remove("d-none");
                }
            }
        } catch (err) {
            if (instructionsErrorEl) {
                instructionsErrorEl.textContent = err?.message || "Could not load instructions.";
                instructionsErrorEl.classList.remove("d-none");
            }
        }

        showOrgModal(instructionsModalEl);
        if (instructionsTextEl && !instructionsTextEl.readOnly) {
            instructionsTextEl.focus();
        }
    }

    async function saveInstructions() {
        if (!pendingInstructionsConvId) return;
        const text = instructionsTextEl ? instructionsTextEl.value.trim() : "";
        if (text.length > 2000) {
            if (instructionsErrorEl) {
                instructionsErrorEl.textContent = "Instructions must be 2,000 characters or fewer.";
                instructionsErrorEl.classList.remove("d-none");
            }
            return;
        }

        try {
            const res = await fetch(`/chat/api/conversations/${pendingInstructionsConvId}/instructions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                },
                body: JSON.stringify({ instructions: text }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (instructionsErrorEl) {
                    instructionsErrorEl.textContent = data.error || "Could not save instructions.";
                    instructionsErrorEl.classList.remove("d-none");
                }
                return;
            }

            originalInstructionsText = text;
            const updated = data.conversation;
            if (updated) {
                if (activeConversation && Number(activeConversation.id) === Number(updated.id)) {
                    activeConversation = { ...activeConversation, ...updated };
                    syncHeaderOrgUI(activeConversation);
                }
                upsertRecentChatItem(updated);
            }
            hideOrgModal(instructionsModalEl);
            showNotice(text ? "AI instructions saved." : "AI instructions cleared.");
        } catch (err) {
            if (instructionsErrorEl) {
                instructionsErrorEl.textContent = err?.message || "Could not save instructions.";
                instructionsErrorEl.classList.remove("d-none");
            }
        }
    }

    async function clearInstructions() {
        if (!pendingInstructionsConvId) return;
        try {
            const res = await fetch(`/chat/api/conversations/${pendingInstructionsConvId}/instructions`, {
                method: "DELETE",
                headers: {
                    ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                },
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (instructionsErrorEl) {
                    instructionsErrorEl.textContent = data.error || "Could not clear instructions.";
                    instructionsErrorEl.classList.remove("d-none");
                }
                return;
            }

            originalInstructionsText = "";
            const updated = data.conversation;
            if (updated) {
                if (activeConversation && Number(activeConversation.id) === Number(updated.id)) {
                    activeConversation = { ...activeConversation, ...updated };
                    syncHeaderOrgUI(activeConversation);
                }
                upsertRecentChatItem(updated);
            }
            if (instructionsTextEl) instructionsTextEl.value = "";
            if (instructionsCharCountEl) instructionsCharCountEl.textContent = "0 / 2000";
            hideOrgModal(instructionsModalEl);
            showNotice("AI instructions cleared.");
        } catch (err) {
            if (instructionsErrorEl) {
                instructionsErrorEl.textContent = err?.message || "Could not clear instructions.";
                instructionsErrorEl.classList.remove("d-none");
            }
        }
    }

    // ----------------------------------------------------------------------
    // Saved Messages & Personal Notes Controller (Phase 2)
    // ----------------------------------------------------------------------

    function isSavedViewOpen() {
        return Boolean(savedMessagesViewEl && !savedMessagesViewEl.classList.contains("d-none"));
    }

    function openSavedMessagesView() {
        if (!savedMessagesViewEl) return;
        if (chatView) chatView.classList.add("d-none");
        if (heroWrap) heroWrap.classList.add("d-none");
        savedMessagesViewEl.classList.remove("d-none");

        if (navSavedMessagesBtnEl) navSavedMessagesBtnEl.classList.add("is-active");
        if (chatFilterSavedBtnEl) {
            chatFilterSavedBtnEl.classList.add("is-active");
            chatFilterSavedBtnEl.setAttribute("aria-pressed", "true");
        }
        [chatFilterAllBtnEl, chatFilterFavoritesBtnEl, chatFilterArchivedBtnEl, chatFilterTrashBtnEl].forEach((btn) => {
            if (btn) {
                btn.classList.remove("is-active");
                btn.setAttribute("aria-pressed", "false");
            }
        });

        activeSavedOffset = 0;
        fetchSavedMessages(false);
    }

    function closeSavedMessagesView() {
        if (!savedMessagesViewEl) return;
        savedMessagesViewEl.classList.add("d-none");

        if (navSavedMessagesBtnEl) navSavedMessagesBtnEl.classList.remove("is-active");
        if (chatFilterSavedBtnEl) {
            chatFilterSavedBtnEl.classList.remove("is-active");
            chatFilterSavedBtnEl.setAttribute("aria-pressed", "false");
        }

        if (activeConversation) {
            if (chatView) chatView.classList.remove("d-none");
            if (heroWrap) heroWrap.classList.add("d-none");
        } else {
            if (chatView) chatView.classList.add("d-none");
            if (heroWrap) heroWrap.classList.remove("d-none");
        }
    }

    async function fetchSavedMessages(append = false) {
        if (activeSavedLoading) return;
        activeSavedLoading = true;
        if (savedLoadingEl && !append) savedLoadingEl.classList.remove("d-none");
        if (savedEmptyEl) savedEmptyEl.classList.add("d-none");
        if (savedPaginationWrapEl) savedPaginationWrapEl.classList.add("d-none");

        const q = (savedSearchInputEl?.value || "").trim();
        const role = savedRoleFilterEl?.value || "";
        const noteStatus = savedNoteFilterEl?.value || "";
        const sort = savedSortSelectEl?.value || "newest";

        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (role) params.set("role", role);
        if (noteStatus === "has_note") params.set("has_note", "true");
        else if (noteStatus === "no_note") params.set("has_note", "false");
        if (sort) params.set("sort", sort);
        params.set("limit", String(activeSavedLimit));
        params.set("offset", String(activeSavedOffset));

        try {
            const res = await fetch(`/chat/api/saved-messages?${params.toString()}`);
            const data = await res.json().catch(() => ({}));
            if (res.ok) {
                const items = data.saved_messages || [];
                activeSavedHasMore = Boolean(data.has_more);
                renderSavedMessages(items, append);
            } else {
                showNotice(data.error || "Could not load saved messages.");
            }
        } catch (err) {
            showNotice("Network error while loading saved messages.");
        } finally {
            activeSavedLoading = false;
            if (savedLoadingEl) savedLoadingEl.classList.add("d-none");
        }
    }

    function renderSavedMessages(items, append = false) {
        if (!savedListEl) return;
        if (!append) {
            savedListEl.innerHTML = "";
        }

        if (!append && items.length === 0) {
            if (savedEmptyEl) savedEmptyEl.classList.remove("d-none");
            if (savedPaginationWrapEl) savedPaginationWrapEl.classList.add("d-none");
            return;
        }

        items.forEach((item) => {
            const card = document.createElement("article");
            card.className = "aic-saved-card";
            card.setAttribute("data-saved-card-id", String(item.id));
            card.setAttribute("data-saved-msg-id", String(item.message_id));

            // Card Header
            const header = document.createElement("div");
            header.className = "aic-saved-card-header";

            const left = document.createElement("div");
            left.className = "d-flex align-items-center gap-2 flex-wrap";

            const roleBadge = document.createElement("span");
            const isUser = item.role === "user";
            roleBadge.className = `aic-saved-role-badge ${isUser ? "is-user" : "is-ai"}`;
            roleBadge.innerHTML = isUser
                ? '<i class="bi bi-person-fill" aria-hidden="true"></i><span>You</span>'
                : '<i class="bi bi-robot" aria-hidden="true"></i><span>Circle AI</span>';

            const convTitleBtn = document.createElement("button");
            convTitleBtn.type = "button";
            convTitleBtn.className = "aic-saved-conv-title-link";
            convTitleBtn.title = item.can_open ? "Open conversation" : "Conversation unavailable";
            const convIcon = document.createElement("i");
            convIcon.className = "bi bi-chat-text";
            convIcon.setAttribute("aria-hidden", "true");
            const convTitleSpan = document.createElement("span");
            convTitleSpan.textContent = item.conversation_title || "";
            convTitleBtn.appendChild(convIcon);
            convTitleBtn.appendChild(convTitleSpan);
            if (item.can_open && item.conversation_id) {
                convTitleBtn.addEventListener("click", () => {
                    navigateToSavedMessage(item.conversation_id, item.message_id);
                });
            } else {
                convTitleBtn.disabled = true;
                convTitleBtn.classList.add("text-muted");
            }

            left.appendChild(roleBadge);
            left.appendChild(convTitleBtn);

            const dateSpan = document.createElement("span");
            dateSpan.className = "aic-saved-card-date";
            if (item.created_at) {
                const parsedDate = new Date(item.created_at);
                dateSpan.textContent = !Number.isNaN(parsedDate.getTime())
                    ? parsedDate.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
                    : "";
            } else {
                dateSpan.textContent = "";
            }

            header.appendChild(left);
            header.appendChild(dateSpan);
            card.appendChild(header);

            // Card Body (Message text)
            const body = document.createElement("div");
            body.className = "aic-saved-card-body";
            body.textContent = item.content || "";
            card.appendChild(body);

            // Note Box
            const noteBox = document.createElement("div");
            noteBox.className = "aic-saved-card-note-box" + (item.note ? "" : " d-none");
            const noteHeader = document.createElement("div");
            noteHeader.className = "aic-saved-card-note-header";
            noteHeader.innerHTML = '<span><i class="bi bi-sticky me-1"></i>Personal Note</span>';

            const noteText = document.createElement("div");
            noteText.className = "aic-saved-card-note-text";
            noteText.textContent = item.note || "";

            noteBox.appendChild(noteHeader);
            noteBox.appendChild(noteText);
            card.appendChild(noteBox);

            // Card Footer Actions
            const footer = document.createElement("div");
            footer.className = "aic-saved-card-actions";

            if (item.can_open && item.conversation_id) {
                const gotoBtn = document.createElement("button");
                gotoBtn.type = "button";
                gotoBtn.className = "btn btn-outline-purple btn-sm";
                gotoBtn.innerHTML = '<i class="bi bi-arrow-up-right me-1"></i>Go to Message';
                gotoBtn.addEventListener("click", () => {
                    navigateToSavedMessage(item.conversation_id, item.message_id);
                });
                footer.appendChild(gotoBtn);
            }

            const copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.className = "btn btn-outline-secondary btn-sm";
            copyBtn.innerHTML = '<i class="bi bi-copy me-1"></i>Copy';
            copyBtn.addEventListener("click", async () => {
                const copied = await writeTextToClipboard(item.content || "");
                if (copied) showNotice("Message copied to clipboard.");
                else showNotice("Unable to copy message.");
            });
            footer.appendChild(copyBtn);

            const noteActionBtn = document.createElement("button");
            noteActionBtn.type = "button";
            noteActionBtn.className = "btn btn-outline-secondary btn-sm";
            noteActionBtn.innerHTML = item.note
                ? '<i class="bi bi-pencil me-1"></i>Edit Note'
                : '<i class="bi bi-sticky me-1"></i>Add Note';
            noteActionBtn.addEventListener("click", () => {
                openSavedNoteModal(item.message_id, item.note || "", item.conversation_title || "");
            });
            footer.appendChild(noteActionBtn);

            const unsaveBtn = document.createElement("button");
            unsaveBtn.type = "button";
            unsaveBtn.className = "btn btn-outline-danger btn-sm";
            unsaveBtn.innerHTML = '<i class="bi bi-bookmark-x me-1"></i>Unsave';
            unsaveBtn.addEventListener("click", async () => {
                try {
                    const res = await fetch(`/chat/api/messages/${item.message_id}/save`, { method: "DELETE" });
                    if (res.ok) {
                        card.remove();
                        // Also update active chat row if present
                        if (messagesListEl) {
                            const row = messagesListEl.querySelector(`[data-message-id="${item.message_id}"]`);
                            if (row && row._messageData) {
                                row._messageData.is_saved = false;
                                row._messageData.saved_note = "";
                                const sBtn = row.querySelector(".aic-msg-save-btn");
                                if (sBtn) {
                                    sBtn.classList.remove("is-saved");
                                    sBtn.innerHTML = '<i class="bi bi-bookmark" aria-hidden="true"></i><span>Save</span>';
                                }
                                const nBtn = row.querySelector(".aic-msg-note-btn");
                                if (nBtn) nBtn.classList.add("d-none");
                            }
                        }
                        if (savedListEl.children.length === 0 && !activeSavedHasMore) {
                            if (savedEmptyEl) savedEmptyEl.classList.remove("d-none");
                        }
                        showNotice("Message removed from saved.");
                    }
                } catch (err) {
                    showNotice("Could not unsave message.");
                }
            });
            footer.appendChild(unsaveBtn);

            card.appendChild(footer);
            savedListEl.appendChild(card);
        });

        if (savedPaginationWrapEl) {
            savedPaginationWrapEl.classList.toggle("d-none", !activeSavedHasMore);
        }
    }

    async function navigateToSavedMessage(conversationId, messageId) {
        closeSavedMessagesView();
        const cid = Number(conversationId);
        if (activeConversation && Number(activeConversation.id) === cid) {
            scrollToAndHighlightMessage(messageId);
        } else {
            await loadConversation(cid);
            setTimeout(() => {
                scrollToAndHighlightMessage(messageId);
            }, 150);
        }
    }

    function scrollToAndHighlightMessage(messageId) {
        if (!messagesListEl) return;
        const row = messagesListEl.querySelector(`[data-message-id="${messageId}"]`);
        if (!row) return;
        if (typeof row.scrollIntoView === "function") {
            row.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        row.classList.add("is-search-highlighted");
        setTimeout(() => {
            row.classList.remove("is-search-highlighted");
        }, 2500);
    }

    function openSavedNoteModal(messageId, currentNote, convTitle) {
        pendingNoteMsgId = Number(messageId);
        if (savedNoteConvTitleEl) {
            savedNoteConvTitleEl.textContent = convTitle ? `Chat: "${convTitle}"` : "";
        }
        if (savedNoteInputEl) {
            savedNoteInputEl.value = currentNote || "";
        }
        if (savedNoteCharCountEl) {
            savedNoteCharCountEl.textContent = `${(currentNote || "").length} / 2000`;
        }
        if (savedNoteErrorEl) {
            savedNoteErrorEl.textContent = "";
            savedNoteErrorEl.classList.add("d-none");
        }
        if (savedNoteClearBtnEl) {
            savedNoteClearBtnEl.classList.toggle("d-none", !Boolean(currentNote));
        }
        showOrgModal(savedNoteModalEl);
        if (savedNoteInputEl) {
            savedNoteInputEl.focus();
        }
    }

    async function savePersonalNote() {
        if (!pendingNoteMsgId) return;
        const text = savedNoteInputEl ? savedNoteInputEl.value.trim() : "";
        if (text.length > 2000) {
            if (savedNoteErrorEl) {
                savedNoteErrorEl.textContent = "Note must be 2,000 characters or fewer.";
                savedNoteErrorEl.classList.remove("d-none");
            }
            return;
        }

        try {
            const res = await fetch(`/chat/api/messages/${pendingNoteMsgId}/save/note`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ note: text }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                if (savedNoteErrorEl) {
                    savedNoteErrorEl.textContent = data.error || "Could not save note.";
                    savedNoteErrorEl.classList.remove("d-none");
                }
                return;
            }

            // Update row in active chat if loaded
            if (messagesListEl) {
                const row = messagesListEl.querySelector(`[data-message-id="${pendingNoteMsgId}"]`);
                if (row && row._messageData) {
                    row._messageData.saved_note = text;
                    const nBtn = row.querySelector(".aic-msg-note-btn");
                    if (nBtn) {
                        nBtn.classList.toggle("has-note", Boolean(text));
                        nBtn.title = text ? `Note: ${text}` : "Add personal note";
                        nBtn.innerHTML = text
                            ? '<i class="bi bi-sticky-fill" aria-hidden="true"></i><span>Note</span>'
                            : '<i class="bi bi-sticky" aria-hidden="true"></i><span>Add Note</span>';
                    }
                }
            }

            // Update card in saved list if view is open
            if (savedListEl) {
                const card = savedListEl.querySelector(`[data-saved-msg-id="${pendingNoteMsgId}"]`);
                if (card) {
                    const noteBox = card.querySelector(".aic-saved-card-note-box");
                    const noteText = card.querySelector(".aic-saved-card-note-text");
                    if (noteBox && noteText) {
                        noteText.textContent = text;
                        noteBox.classList.toggle("d-none", !Boolean(text));
                    }
                }
            }

            hideOrgModal(savedNoteModalEl);
            showNotice(text ? "Personal note saved." : "Personal note cleared.");
        } catch (err) {
            if (savedNoteErrorEl) {
                savedNoteErrorEl.textContent = err?.message || "Could not save note.";
                savedNoteErrorEl.classList.remove("d-none");
            }
        }
    }

    async function clearPersonalNote() {
        if (!pendingNoteMsgId) return;
        if (savedNoteInputEl) savedNoteInputEl.value = "";
        await savePersonalNote();
    }

    function renderSearchResults(results, query, append) {
        if (!sidebarSearchResultsEl) return;
        if (!append) {
            sidebarSearchResultsEl.innerHTML = "";
        }
        results.forEach((item) => {
            const li = document.createElement("li");
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "aic-search-result-btn";
            btn.setAttribute("data-search-result", "");
            btn.setAttribute("data-conversation-id", String(item.conversation_id));
            if (item.message_id) {
                btn.setAttribute("data-message-id", String(item.message_id));
            }

            const top = document.createElement("div");
            top.className = "aic-search-result-top";

            const titleEl = document.createElement("span");
            titleEl.className = "aic-search-result-title";
            titleEl.appendChild(buildHighlightedFragment(item.conversation_title || "Untitled Chat", query));

            const metaEl = document.createElement("span");
            metaEl.className = "aic-search-result-meta";
            const roleLabel = item.role === "assistant"
                ? "AI"
                : item.role === "user"
                    ? "You"
                    : "Title";
            metaEl.textContent = item.last_activity ? `${roleLabel} · ${item.last_activity}` : roleLabel;

            top.appendChild(titleEl);
            top.appendChild(metaEl);

            const previewEl = document.createElement("div");
            previewEl.className = "aic-search-result-preview";
            previewEl.appendChild(buildHighlightedFragment(item.preview_text || "", query));

            btn.appendChild(top);
            btn.appendChild(previewEl);
            li.appendChild(btn);
            sidebarSearchResultsEl.appendChild(li);
        });
    }

    function clearSidebarSearch() {
        sidebarSearchReqGen += 1;
        sidebarSearchQuery = "";
        sidebarSearchOffset = 0;
        sidebarSearchTotal = 0;
        sidebarSearchHasMore = false;
        if (sidebarSearchInputEl) sidebarSearchInputEl.value = "";
        if (sidebarClearSearchBtnEl) sidebarClearSearchBtnEl.classList.add("d-none");
        if (sidebarSearchLoadingEl) sidebarSearchLoadingEl.classList.add("d-none");
        if (sidebarSearchPanelEl) sidebarSearchPanelEl.classList.add("d-none");
        if (sidebarSearchResultsEl) sidebarSearchResultsEl.innerHTML = "";
        if (sidebarSearchEmptyEl) sidebarSearchEmptyEl.classList.add("d-none");
        if (sidebarSearchErrorEl) sidebarSearchErrorEl.classList.add("d-none");
        if (sidebarSearchLoadMoreBtnEl) sidebarSearchLoadMoreBtnEl.classList.add("d-none");
        if (sidebarListsWrapEl) sidebarListsWrapEl.classList.remove("d-none");
    }

    async function runSidebarSearch(append = false) {
        const rawQ = (sidebarSearchInputEl?.value || "").trim();
        if (!rawQ) {
            clearSidebarSearch();
            return;
        }
        sidebarSearchQuery = rawQ;
        if (!append) {
            sidebarSearchOffset = 0;
        }
        const reqGen = ++sidebarSearchReqGen;
        if (sidebarClearSearchBtnEl) sidebarClearSearchBtnEl.classList.remove("d-none");
        if (sidebarSearchLoadingEl) sidebarSearchLoadingEl.classList.remove("d-none");
        if (sidebarSearchPanelEl) sidebarSearchPanelEl.classList.remove("d-none");
        if (sidebarListsWrapEl) sidebarListsWrapEl.classList.add("d-none");
        if (sidebarSearchErrorEl) sidebarSearchErrorEl.classList.add("d-none");
        if (sidebarSearchEmptyEl) sidebarSearchEmptyEl.classList.add("d-none");

        try {
            const params = new URLSearchParams({
                q: rawQ,
                limit: "20",
                offset: String(sidebarSearchOffset),
            });
            const res = await fetch(`/chat/api/search?${params.toString()}`);
            if (reqGen !== sidebarSearchReqGen) return;
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.error || "Search failed.");
            }
            const items = Array.isArray(data.results) ? data.results : [];
            sidebarSearchTotal = Number(data.total_count || 0);
            sidebarSearchHasMore = Boolean(data.has_more);
            sidebarSearchOffset = Number(data.offset || 0) + items.length;

            renderSearchResults(items, rawQ, append);
            if (sidebarSearchCountEl) {
                sidebarSearchCountEl.textContent = sidebarSearchTotal === 1
                    ? "1 match"
                    : `${sidebarSearchTotal} matches`;
            }
            if (sidebarSearchEmptyEl) {
                sidebarSearchEmptyEl.classList.toggle("d-none", sidebarSearchTotal > 0 || items.length > 0);
            }
            if (sidebarSearchLoadMoreBtnEl) {
                sidebarSearchLoadMoreBtnEl.classList.toggle("d-none", !sidebarSearchHasMore);
            }
        } catch (err) {
            if (reqGen !== sidebarSearchReqGen) return;
            if (sidebarSearchErrorEl) {
                sidebarSearchErrorEl.textContent = err?.message || "Could not complete search.";
                sidebarSearchErrorEl.classList.remove("d-none");
            }
        } finally {
            if (reqGen === sidebarSearchReqGen && sidebarSearchLoadingEl) {
                sidebarSearchLoadingEl.classList.add("d-none");
            }
        }
    }

    function joinConversationSocketRoom(conversationId) {
        if (!socket || !conversationId) return;
        if (joinedRoomId && joinedRoomId !== conversationId) {
            socket.emit("leave_conversation", { conversation_id: joinedRoomId });
        }
        joinedRoomId = conversationId;
        socket.emit("join_conversation", {
            conversation_id: conversationId,
            share_token: activeShareToken,
        });
    }

    function openConversationView(conversation, pushUrl = true) {
        stopSpeech();
        activeConversation = conversation;
        translationBatchGen += 1;
        translationQueue = [];

        if (heroWrap) heroWrap.classList.add("d-none");
        if (chatView) chatView.classList.remove("d-none");
        if (chatCanvas) chatCanvas.classList.add("is-chat-active");
        if (savedMessagesViewEl) savedMessagesViewEl.classList.add("d-none");
        if (navSavedMessagesBtnEl) navSavedMessagesBtnEl.classList.remove("is-active");
        if (chatFilterSavedBtnEl) {
            chatFilterSavedBtnEl.classList.remove("is-active");
            chatFilterSavedBtnEl.setAttribute("aria-pressed", "false");
        }

        if (conversationTitleEl) {
            conversationTitleEl.textContent = conversation.title || "New Chat";
        }
        if (conversationModelEl) {
            conversationModelEl.textContent = conversation.model || getSelectedModel();
        }

        syncSharingUI(conversation);
        syncHeaderOrgUI(conversation);

        if (messagesListEl) {
            messagesListEl.innerHTML = "";
            const messages = conversation.messages || [];
            if (messages.length === 0) {
                renderEmptyThreadNotice();
            } else {
                messages.forEach((msg) => {
                    messagesListEl.appendChild(createMessageElement(msg));
                    enqueueTranslation(msg);
                });
            }
        }

        upsertRecentChatItem(conversation);
        setSidebarActiveChat(conversation.id);
        joinConversationSocketRoom(conversation.id);

        if (pushUrl && !activeShareToken && window.location.pathname !== `/chat/${conversation.id}`) {
            window.history.pushState({ conversationId: conversation.id }, "", `/chat/${conversation.id}`);
        }

        scrollChatToBottom();
    }

    if (socket) {
        socket.on("connect", () => {
            if (activeConversation?.id) {
                joinConversationSocketRoom(activeConversation.id);
            }
        });

        socket.on("message_created", (payload) => {
            if (!payload || !activeConversation || payload.conversation_id !== activeConversation.id) {
                return;
            }
            const msg = payload.message;
            if (!msg || !messagesListEl) return;

            document.getElementById("aicEmptyThread")?.remove();
            if (msg.role === "assistant") {
                document.getElementById("aicTypingIndicator")?.remove();
            }

            if (msg.id && messagesListEl.querySelector(`[data-message-id="${msg.id}"]`)) {
                return;
            }
            // Skip duplicate if this client just appended an optimistic text message waiting for ID assignment
            if (
                msg.role === "user" &&
                !msg.voice_attachment &&
                isSending &&
                messagesListEl.querySelector("[data-pending-user='true']")
            ) {
                return;
            }

            const newRow = createMessageElement(msg);
            messagesListEl.appendChild(newRow);
            enqueueTranslation(msg);
            if (msg.role === "assistant") {
                maybeAutoReadAssistantMessage(newRow, msg);
            }
            if (payload.conversation_title && conversationTitleEl) {
                activeConversation.title = payload.conversation_title;
                conversationTitleEl.textContent = payload.conversation_title;
                upsertRecentChatItem(activeConversation);
            }
            scrollChatToBottom();
        });

        socket.on("ai_typing", (payload) => {
            if (!payload || !activeConversation || payload.conversation_id !== activeConversation.id) {
                return;
            }
            if (!messagesListEl) return;
            const existing = document.getElementById("aicTypingIndicator");
            if (payload.active && !existing) {
                messagesListEl.appendChild(createLoadingIndicator());
                scrollChatToBottom();
            } else if (!payload.active && existing && !isSending && !isUploadingVoice) {
                existing.remove();
            }
        });

        socket.on("ai_error", (payload) => {
            if (!payload || !activeConversation || payload.conversation_id !== activeConversation.id) {
                return;
            }
            if (isSending || isUploadingVoice) return; // Handled directly by sender's HTTP response
            document.getElementById("aicTypingIndicator")?.remove();
            if (payload.error?.message && messagesListEl) {
                messagesListEl.appendChild(createAiErrorElement(payload.error.message));
                scrollChatToBottom();
            }
        });

        socket.on("message_updated", (payload) => {
            if (!payload || !activeConversation || payload.conversation_id !== activeConversation.id) {
                return;
            }
            if (payload.conversation_title && conversationTitleEl) {
                activeConversation.title = payload.conversation_title;
                conversationTitleEl.textContent = payload.conversation_title;
                upsertRecentChatItem(activeConversation);
            }
            applyMessageUpdate(payload.message);
        });

        socket.on("conversation_renamed", (payload) => {
            if (!payload || !payload.conversation_id || !payload.title) return;
            const cid = Number(payload.conversation_id);
            if (activeConversation && Number(activeConversation.id) === cid) {
                activeConversation.title = payload.title;
                if (conversationTitleEl) conversationTitleEl.textContent = payload.title;
            }
            const existing = sidebarConversations.find((c) => Number(c.id) === cid);
            if (existing) {
                existing.title = payload.title;
                renderSidebarConversations();
            }
        });

        socket.on("conversation_instructions_updated", (payload) => {
            if (!payload || !payload.conversation_id) return;
            const cid = Number(payload.conversation_id);
            if (activeConversation && Number(activeConversation.id) === cid) {
                activeConversation.has_system_instructions = Boolean(payload.has_system_instructions);
                activeConversation.system_instructions = payload.system_instructions || "";
                syncHeaderOrgUI(activeConversation);
            }
            const existing = sidebarConversations.find((c) => Number(c.id) === cid);
            if (existing) {
                existing.has_system_instructions = Boolean(payload.has_system_instructions);
                existing.system_instructions = payload.system_instructions || "";
            }
        });

        socket.on("sharing_updated", async (payload) => {
            if (!payload || !activeConversation || payload.conversation_id !== activeConversation.id) {
                return;
            }
            if (activeConversation.access_role === "owner") {
                return;
            }
            if (payload.link_revoked && activeShareToken) {
                showNotice("The owner revoked this share link.");
                window.setTimeout(() => window.location.reload(), 900);
                return;
            }
            if (
                payload.revoked_public_id &&
                currentUserProfile?.public_id === payload.revoked_public_id
            ) {
                showNotice("Your access to this conversation was revoked.");
                window.setTimeout(() => window.location.reload(), 900);
                return;
            }
            try {
                await loadConversation(activeConversation.id, false);
            } catch (err) {
                window.location.reload();
            }
        });
    }

    // ----------------------------------------------------------------------
    // API Calls: New Chat, Load Chat, Send Message, Share Actions
    // ----------------------------------------------------------------------
    async function createNewConversation(focusInput = true) {
        activeShareToken = null;
        const response = await fetch("/chat/api/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model: getSelectedModel() }),
        });

        if (!response.ok) {
            throw new Error("Could not create a new conversation.");
        }

        const data = await response.json();
        openConversationView(data.conversation, true);

        if (focusInput && composerInput) {
            composerInput.focus();
        }
        if (isMobileViewport()) {
            closeMobileSidebar();
        }
        return data.conversation;
    }

    async function loadConversation(conversationId, pushUrl = true, highlightMessageId = null) {
        const query = activeShareToken ? `?share=${encodeURIComponent(activeShareToken)}` : "";
        const response = await fetch(`/chat/api/conversations/${conversationId}${query}`);
        if (!response.ok) {
            throw new Error("Could not load the selected conversation.");
        }

        const data = await response.json();
        openConversationView(data.conversation, pushUrl);

        if (highlightMessageId) {
            highlightTargetMessage(highlightMessageId);
        }

        if (isMobileViewport()) {
            closeMobileSidebar();
        }
    }

    function setImageMode(enabled) {
        activeImageMode = Boolean(enabled);
        if (imageModeBtn) {
            imageModeBtn.classList.toggle("is-active", activeImageMode);
            imageModeBtn.setAttribute("aria-pressed", activeImageMode ? "true" : "false");
        }
        if (imageModePanelEl) {
            imageModePanelEl.classList.toggle("d-none", !activeImageMode);
        }
        if (composerInput) {
            composerInput.placeholder = activeImageMode
                ? "Describe the image you want to generate..."
                : "Message AI Circle...";
        }
    }

    async function dispatchConversationTurn({
        userDisplayText,
        endpointSuffix,
        requestBody,
        loadingLabel,
        failureFallback,
        isImageTurn = false,
    }) {
        if (isSending) return;
        if (activeConversation && !activeConversation.can_send) {
            showNotice("This conversation is read-only.");
            return;
        }

        isSending = true;
        if (sendBtn) sendBtn.disabled = true;

        let pendingRow = null;

        try {
            if (!activeConversation) {
                await createNewConversation(false);
            }

            document.getElementById("aicEmptyThread")?.remove();

            const optimisticUserMsg = {
                role: "user",
                content: userDisplayText,
                sender: currentUserProfile,
            };
            if (messagesListEl) {
                pendingRow = createMessageElement(optimisticUserMsg);
                pendingRow.setAttribute("data-pending-user", "true");
                messagesListEl.appendChild(pendingRow);
                if (!document.getElementById("aicTypingIndicator")) {
                    messagesListEl.appendChild(createLoadingIndicator(loadingLabel));
                }
                scrollChatToBottom();
            }

            if (composerInput) {
                composerInput.value = "";
                autoResizeTextarea(composerInput);
            }
            if (isImageTurn) {
                setImageMode(false);
            }

            const response = await fetch(`/chat/api/conversations/${activeConversation.id}/${endpointSuffix}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                },
                body: JSON.stringify(requestBody),
            });

            document.getElementById("aicTypingIndicator")?.remove();

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                pendingRow?.remove();
                showNotice(data.error || failureFallback);
                if (messagesListEl) {
                    messagesListEl.appendChild(
                        createAiErrorElement(data.error || failureFallback)
                    );
                    scrollChatToBottom();
                }
                return;
            }

            // Reconcile optimistic user message with saved DB message (adds ID + Edit control)
            if (pendingRow && data.user_message) {
                const confirmedRow = createMessageElement(data.user_message);
                pendingRow.replaceWith(confirmedRow);
            }

            activeConversation = {
                ...activeConversation,
                ...data.conversation,
            };
            if (conversationTitleEl) {
                conversationTitleEl.textContent = activeConversation.title;
            }
            upsertRecentChatItem(activeConversation);
            syncSharingUI(activeConversation);

            if (data.assistant_message && messagesListEl) {
                if (!messagesListEl.querySelector(`[data-message-id="${data.assistant_message.id}"]`)) {
                    const aiRow = createMessageElement(data.assistant_message);
                    messagesListEl.appendChild(aiRow);
                    if (!isImageTurn) {
                        maybeAutoReadAssistantMessage(aiRow, data.assistant_message);
                    }
                }
            } else if (data.ai_error && messagesListEl) {
                messagesListEl.appendChild(createAiErrorElement(data.ai_error.message));
            }

            scrollChatToBottom();
        } catch (err) {
            document.getElementById("aicTypingIndicator")?.remove();
            const msg = err?.message || "Network error while sending request.";
            showNotice(msg);
            if (messagesListEl) {
                messagesListEl.appendChild(createAiErrorElement(msg));
                scrollChatToBottom();
            }
        } finally {
            isSending = false;
            if (sendBtn) sendBtn.disabled = false;
            composerInput?.focus();
        }
    }

    async function sendChatMessage(content) {
        return dispatchConversationTurn({
            userDisplayText: content,
            endpointSuffix: "messages",
            requestBody: {
                content,
                model: getSelectedModel(),
                share_token: activeShareToken,
            },
            loadingLabel: "AI Circle is thinking",
            failureFallback: "Failed to send message.",
            isImageTurn: false,
        });
    }

    function formatPuterImageError(err) {
        if (!err) return "Image generation failed via Puter.js. Please try again.";
        if (typeof err === "string") return err;
        const msg = err.message || err.error?.message || err.detail;
        if (msg) return String(msg);
        return "Image generation failed via Puter.js. Please try again.";
    }

    function dataUrlToBlob(dataUrl) {
        const match = String(dataUrl || "").match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/i);
        if (!match) return null;
        const mime = match[1].toLowerCase();
        const binStr = atob(match[2]);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i += 1) {
            bytes[i] = binStr.charCodeAt(i);
        }
        return new Blob([bytes], { type: mime });
    }

    async function puterImageResultToBlob(result) {
        if (result instanceof Blob) {
            return result;
        }
        const src = typeof result === "string" ? result : result?.src;
        if (!src) {
            throw new Error("Puter.js did not return a generated image.");
        }
        if (src.startsWith("data:")) {
            const directBlob = dataUrlToBlob(src);
            if (directBlob) return directBlob;
        }
        try {
            const fetched = await fetch(src);
            if (fetched.ok) {
                const blob = await fetched.blob();
                if (blob && blob.size > 0) return blob;
            }
        } catch (err) {
            // Fall back to canvas extraction for loaded <img> elements
        }
        if (result && typeof result === "object" && result.naturalWidth && result.naturalHeight) {
            const canvas = document.createElement("canvas");
            canvas.width = result.naturalWidth;
            canvas.height = result.naturalHeight;
            const ctx2d = canvas.getContext?.("2d");
            if (ctx2d) {
                ctx2d.drawImage(result, 0, 0);
                const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
                if (pngBlob) return pngBlob;
            }
        }
        throw new Error("Could not read generated image data from Puter.js.");
    }

    async function sendImageGenerationPrompt(prompt) {
        if (isSending) return;
        if (activeConversation && !activeConversation.can_send) {
            showNotice("This conversation is read-only.");
            return;
        }

        if (typeof window.puter?.ai?.txt2img !== "function") {
            const msg = "Puter.js image module is unavailable. Check your internet connection and refresh.";
            showNotice(msg);
            if (messagesListEl) {
                messagesListEl.appendChild(createAiErrorElement(msg));
                scrollChatToBottom();
            }
            return;
        }

        isSending = true;
        if (sendBtn) sendBtn.disabled = true;

        let pendingRow = null;

        try {
            if (!activeConversation) {
                await createNewConversation(false);
            }

            document.getElementById("aicEmptyThread")?.remove();

            const optimisticUserMsg = {
                role: "user",
                content: prompt,
                sender: currentUserProfile,
            };
            if (messagesListEl) {
                pendingRow = createMessageElement(optimisticUserMsg);
                pendingRow.setAttribute("data-pending-user", "true");
                messagesListEl.appendChild(pendingRow);
                if (!document.getElementById("aicTypingIndicator")) {
                    messagesListEl.appendChild(createLoadingIndicator("Generating image"));
                }
                scrollChatToBottom();
            }

            if (composerInput) {
                composerInput.value = "";
                autoResizeTextarea(composerInput);
            }
            setImageMode(false);

            const puterResult = await window.puter.ai.txt2img(prompt);
            const imageBlob = await puterImageResultToBlob(puterResult);
            const mime = (imageBlob.type || "image/png").toLowerCase();
            const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";

            const formData = new FormData();
            formData.append("prompt", prompt);
            formData.append("model", "Puter AI Image");
            formData.append("image", imageBlob, `puter-image.${ext}`);
            if (activeShareToken) {
                formData.append("share_token", activeShareToken);
            }

            const response = await fetch(`/chat/api/conversations/${activeConversation.id}/images`, {
                method: "POST",
                headers: {
                    ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                },
                body: formData,
            });

            document.getElementById("aicTypingIndicator")?.remove();

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                pendingRow?.remove();
                const errMsg = data.error || "Failed to save generated image.";
                showNotice(errMsg);
                if (messagesListEl) {
                    messagesListEl.appendChild(createAiErrorElement(errMsg));
                    scrollChatToBottom();
                }
                return;
            }

            if (pendingRow && data.user_message) {
                const confirmedRow = createMessageElement(data.user_message);
                pendingRow.replaceWith(confirmedRow);
            }

            activeConversation = {
                ...activeConversation,
                ...data.conversation,
            };
            if (conversationTitleEl) {
                conversationTitleEl.textContent = activeConversation.title;
            }
            upsertRecentChatItem(activeConversation);
            syncSharingUI(activeConversation);

            if (data.assistant_message && messagesListEl) {
                if (!messagesListEl.querySelector(`[data-message-id="${data.assistant_message.id}"]`)) {
                    const aiRow = createMessageElement(data.assistant_message);
                    messagesListEl.appendChild(aiRow);
                }
            } else if (data.ai_error && messagesListEl) {
                messagesListEl.appendChild(createAiErrorElement(data.ai_error.message));
            }

            scrollChatToBottom();
        } catch (err) {
            document.getElementById("aicTypingIndicator")?.remove();
            const msg = formatPuterImageError(err);
            showNotice(msg);
            if (messagesListEl) {
                messagesListEl.appendChild(createAiErrorElement(msg));
                scrollChatToBottom();
            }
        } finally {
            isSending = false;
            if (sendBtn) sendBtn.disabled = false;
            composerInput?.focus();
        }
    }

    // ----------------------------------------------------------------------
    // Share Modal Event Bindings
    // ----------------------------------------------------------------------
    if (generateShareBtn) {
        generateShareBtn.addEventListener("click", async () => {
            if (!activeConversation) return;
            const selectedMode =
                document.querySelector('input[name="aicShareMode"]:checked')?.value || "collaborative";

            generateShareBtn.disabled = true;
            try {
                const resp = await fetch(`/chat/api/conversations/${activeConversation.id}/share`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ mode: selectedMode }),
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    showNotice(data.error || "Could not generate share link.");
                    return;
                }
                activeConversation = { ...activeConversation, ...data.conversation };
                syncSharingUI(activeConversation);
                showNotice(
                    selectedMode === "read_only"
                        ? "Read-Only share link is active."
                        : "Collaborative invite link is active."
                );
            } catch (err) {
                showNotice("Network error while updating sharing settings.");
            } finally {
                generateShareBtn.disabled = false;
            }
        });
    }

    if (revokeShareBtn) {
        revokeShareBtn.addEventListener("click", async () => {
            if (!activeConversation) return;
            revokeShareBtn.disabled = true;
            try {
                const resp = await fetch(`/chat/api/conversations/${activeConversation.id}/share/revoke`, {
                    method: "POST",
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    showNotice(data.error || "Could not revoke share link.");
                    return;
                }
                activeConversation = { ...activeConversation, ...data.conversation };
                syncSharingUI(activeConversation);
                showNotice("Share link revoked. Conversation is private again.");
            } catch (err) {
                showNotice("Network error while revoking share link.");
            } finally {
                revokeShareBtn.disabled = false;
            }
        });
    }

    if (copyShareLinkBtn && shareLinkInput) {
        copyShareLinkBtn.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(shareLinkInput.value);
                showNotice("Share link copied to clipboard.");
            } catch (err) {
                shareLinkInput.select();
                showNotice("Select and copy the share link.");
            }
        });
    }

    // ----------------------------------------------------------------------
    // Language Settings Modal Bindings
    // ----------------------------------------------------------------------
    function syncLanguageUI(
        language,
        autoTranslate = activeAutoTranslate,
        autoReadAi = activeAutoReadAi,
        aiVoiceKey = activeAiVoiceKey
    ) {
        activePreferredLanguage = language || "English";
        activeAutoTranslate = Boolean(autoTranslate);
        activeAutoReadAi = Boolean(autoReadAi);
        activeAiVoiceKey = aiVoiceKey || "auto";
        if (preferredLanguageSelectEl) {
            preferredLanguageSelectEl.value = activePreferredLanguage;
        }
        if (autoTranslateToggleEl) {
            autoTranslateToggleEl.checked = activeAutoTranslate;
        }
        if (autoReadToggleEl) {
            autoReadToggleEl.checked = activeAutoReadAi;
        }
        populateAiVoiceOptions();
        if (sidebarLanguageBadgeEl) {
            sidebarLanguageBadgeEl.textContent = activePreferredLanguage;
        }
    }

    if (isSpeechSynthesisSupported()) {
        populateAiVoiceOptions();
        try {
            window.speechSynthesis.addEventListener?.("voiceschanged", populateAiVoiceOptions);
        } catch (err) {
            // Ignore if EventTarget not implemented
        }
    } else {
        populateAiVoiceOptions();
    }

    if (previewVoiceBtn) {
        previewVoiceBtn.addEventListener("click", () => previewSelectedAiVoice());
    }

    if (useAutoVoiceBtn) {
        useAutoVoiceBtn.addEventListener("click", () => {
            switchToAutoSelectVoice();
            renderCustomVoicesList();
            showNotice("AI Voice switched to Auto-select.");
        });
    }

    if (addCustomVoiceBtn && customVoiceCreatorEl) {
        addCustomVoiceBtn.addEventListener("click", () => {
            const isHidden = customVoiceCreatorEl.classList.contains("d-none");
            if (isHidden) {
                resetCustomVoiceCreator(false);
                customVoiceCreatorEl.classList.remove("d-none");
                customVoiceNameInputEl?.focus();
            } else {
                resetCustomVoiceCreator(true);
            }
        });
    }

    if (cancelCustomVoiceBtn) {
        cancelCustomVoiceBtn.addEventListener("click", () => resetCustomVoiceCreator(true));
    }

    if (customRecordSampleBtn) {
        customRecordSampleBtn.addEventListener("click", () => startCustomSampleRecording());
    }

    if (customStopSampleBtn) {
        customStopSampleBtn.addEventListener("click", stopCustomSampleRecording);
    }

    if (customClearSampleBtn) {
        customClearSampleBtn.addEventListener("click", () => {
            clearCustomSample();
            clearCustomVoiceError();
        });
    }

    if (customAudioFileInputEl) {
        customAudioFileInputEl.addEventListener("change", (event) => {
            clearCustomVoiceError();
            const file = event.target?.files?.[0];
            if (!file) return;
            setCustomSampleReady(file, file.name || "sample-upload.wav", `Selected file: ${file.name}`);
        });
    }

    if (createCustomVoiceBtn) {
        createCustomVoiceBtn.addEventListener("click", () => handleCreateCustomVoice());
    }

    loadCustomVoices();
    loadPocketTtsVoices();

    if (pocketRefreshBtn) {
        pocketRefreshBtn.addEventListener("click", () => loadPocketTtsVoices());
    }

    if (pocketSpeakBtn) {
        pocketSpeakBtn.addEventListener("click", () => {
            const voiceId = pocketVoiceSelectEl?.value || "alba";
            const customText = pocketTextInputEl?.value?.trim() || VOICE_PREVIEW_SAMPLES.English;
            previewPocketVoice(voiceId, customText, pocketSpeakBtn);
        });
    }

    function clearPocketSample() {
        if (pocketSampleTimerInterval) {
            window.clearInterval(pocketSampleTimerInterval);
            pocketSampleTimerInterval = null;
        }
        if (pocketSampleRecorder && pocketSampleRecorder.state !== "inactive") {
            try {
                pocketSampleRecorder.stop();
            } catch (err) {
                // Ignore stop error
            }
        }
        if (pocketSampleStream) {
            pocketSampleStream.getTracks().forEach((t) => {
                try {
                    t.stop();
                } catch (err) {
                    // Ignore
                }
            });
            pocketSampleStream = null;
        }
        pocketSampleRecorder = null;
        pocketSampleChunks = [];
        pocketSampleBlob = null;
        pocketSampleFilename = "";
        isRecordingPocketSample = false;
        if (pocketSamplePreviewUrl) {
            URL.revokeObjectURL(pocketSamplePreviewUrl);
            pocketSamplePreviewUrl = null;
        }
        if (pocketSamplePreviewAudioEl) {
            pocketSamplePreviewAudioEl.removeAttribute("src");
            pocketSamplePreviewAudioEl.load?.();
        }
        if (pocketSamplePreviewWrapEl) pocketSamplePreviewWrapEl.classList.add("d-none");
        if (pocketStopBtn) pocketStopBtn.classList.add("d-none");
        if (pocketRecordBtn) pocketRecordBtn.disabled = false;
        if (pocketRecordTimerEl) {
            pocketRecordTimerEl.classList.add("d-none");
            pocketRecordTimerEl.textContent = "0:00";
        }
        if (pocketWavFileInputEl) pocketWavFileInputEl.value = "";
        if (pocketSampleStatusEl) {
            pocketSampleStatusEl.textContent =
                "Record a 5–30 second speech sample using your microphone or choose a .wav file.";
        }
    }

    function setPocketSampleReady(blob, filename, statusLabel) {
        pocketSampleBlob = blob;
        pocketSampleFilename = filename;
        if (pocketSamplePreviewUrl) {
            URL.revokeObjectURL(pocketSamplePreviewUrl);
        }
        pocketSamplePreviewUrl = URL.createObjectURL(blob);
        if (pocketSamplePreviewAudioEl) {
            pocketSamplePreviewAudioEl.src = pocketSamplePreviewUrl;
        }
        if (pocketSamplePreviewWrapEl) pocketSamplePreviewWrapEl.classList.remove("d-none");
        if (pocketSampleStatusEl) pocketSampleStatusEl.textContent = statusLabel;
        if (pocketStatusNoteEl) pocketStatusNoteEl.classList.add("d-none");
    }

    async function startPocketSampleRecording() {
        if (isRecordingPocketSample) return;
        clearPocketSample();
        if (pocketStatusNoteEl) pocketStatusNoteEl.classList.add("d-none");

        if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder !== "function") {
            const msg = "Microphone recording is not supported in this browser. Choose a .wav file instead.";
            if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                pocketStatusNoteTextEl.textContent = msg;
                pocketStatusNoteEl.classList.remove("d-none");
            }
            return;
        }

        try {
            pocketSampleStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            const msg = mapMicrophoneError(err);
            if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                pocketStatusNoteTextEl.textContent = msg;
                pocketStatusNoteEl.classList.remove("d-none");
            }
            return;
        }

        try {
            const preferredMime = getSupportedAudioMimeType();
            pocketSampleRecorder = preferredMime
                ? new window.MediaRecorder(pocketSampleStream, { mimeType: preferredMime })
                : new window.MediaRecorder(pocketSampleStream);
        } catch (err) {
            clearPocketSample();
            if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                pocketStatusNoteTextEl.textContent = "Could not start audio recorder. Please choose a .wav file instead.";
                pocketStatusNoteEl.classList.remove("d-none");
            }
            return;
        }

        isRecordingPocketSample = true;
        pocketSampleChunks = [];
        pocketSampleStartedMs = Date.now();

        if (pocketRecordBtn) pocketRecordBtn.disabled = true;
        if (pocketStopBtn) pocketStopBtn.classList.remove("d-none");
        if (pocketRecordTimerEl) {
            pocketRecordTimerEl.textContent = "0:00";
            pocketRecordTimerEl.classList.remove("d-none");
        }
        if (pocketSampleStatusEl) {
            pocketSampleStatusEl.textContent = "Recording own voice... Speak clearly for 5–30 seconds, then press Stop.";
        }

        pocketSampleRecorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
                pocketSampleChunks.push(ev.data);
            }
        };

        pocketSampleRecorder.onstop = () => {
            if (pocketSampleTimerInterval) {
                window.clearInterval(pocketSampleTimerInterval);
                pocketSampleTimerInterval = null;
            }
            if (pocketSampleStream) {
                pocketSampleStream.getTracks().forEach((t) => {
                    try {
                        t.stop();
                    } catch (err) {
                        // Ignore
                    }
                });
                pocketSampleStream = null;
            }
            isRecordingPocketSample = false;
            if (pocketRecordBtn) pocketRecordBtn.disabled = false;
            if (pocketStopBtn) pocketStopBtn.classList.add("d-none");

            const mime = pocketSampleRecorder?.mimeType || "audio/webm";
            const blob = new Blob(pocketSampleChunks, { type: mime });
            pocketSampleChunks = [];
            if (!blob || blob.size === 0) {
                if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                    pocketStatusNoteTextEl.textContent = "Recorded sample is empty. Please try again.";
                    pocketStatusNoteEl.classList.remove("d-none");
                }
                return;
            }
            const ext = getAudioExtension(mime);
            setPocketSampleReady(blob, `my_voice.${ext}`, "Recorded voice ready. Enter a Voice Name and click Save Voice.");
        };

        pocketSampleTimerInterval = window.setInterval(() => {
            if (pocketRecordTimerEl) {
                pocketRecordTimerEl.textContent = formatVoiceDuration((Date.now() - pocketSampleStartedMs) / 1000);
            }
        }, 250);

        pocketSampleRecorder.start(250);
    }

    function stopPocketSampleRecording() {
        if (pocketSampleRecorder && pocketSampleRecorder.state !== "inactive") {
            pocketSampleRecorder.stop();
        }
    }

    if (pocketRecordBtn) {
        pocketRecordBtn.addEventListener("click", () => startPocketSampleRecording());
    }

    if (pocketStopBtn) {
        pocketStopBtn.addEventListener("click", () => stopPocketSampleRecording());
    }

    if (pocketClearSampleBtn) {
        pocketClearSampleBtn.addEventListener("click", () => clearPocketSample());
    }

    if (pocketWavFileInputEl) {
        pocketWavFileInputEl.addEventListener("change", () => {
            const file = pocketWavFileInputEl.files?.[0];
            if (!file) return;
            if (pocketRecordBtn) pocketRecordBtn.disabled = false;
            if (pocketStopBtn) pocketStopBtn.classList.add("d-none");
            isRecordingPocketSample = false;
            setPocketSampleReady(file, file.name, `Selected file: ${file.name}`);
            if (pocketVoiceIdInputEl && !pocketVoiceIdInputEl.value.trim()) {
                pocketVoiceIdInputEl.value = file.name.replace(/\.wav$/i, "");
            }
        });
    }

    if (pocketUploadBtn) {
        pocketUploadBtn.addEventListener("click", async () => {
            const client = window.AICirclePocketTTS;
            if (!client) return;
            const fileFromInput = pocketWavFileInputEl?.files?.[0] || null;
            const rawSample = pocketSampleBlob || fileFromInput;
            if (!rawSample) {
                if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                    pocketStatusNoteTextEl.textContent = "Please record a voice sample or choose a .wav file first.";
                    pocketStatusNoteEl.classList.remove("d-none");
                }
                return;
            }
            const fallbackName = (pocketSampleFilename || fileFromInput?.name || "my_voice").replace(/\.[^.]+$/, "");
            const voiceId = (pocketVoiceIdInputEl?.value || fallbackName || "my_voice").trim();
            if (!voiceId) return;

            pocketUploadBtn.disabled = true;
            try {
                const wavBlob = typeof client.blobToWavBlob === "function"
                    ? await client.blobToWavBlob(rawSample)
                    : rawSample;
                const res = await client.uploadVoiceSample(voiceId, wavBlob, `${voiceId}.wav`);
                if (pocketVoiceIdInputEl) pocketVoiceIdInputEl.value = "";
                clearPocketSample();
                await loadPocketTtsVoices();
                if (pocketVoiceSelectEl) pocketVoiceSelectEl.value = res.voice_id;
                activeAiVoiceKey = `pocket:${res.voice_id}`;
                try {
                    localStorage.setItem("aic-ai-voice", activeAiVoiceKey);
                } catch (err) {
                    // Ignore storage errors
                }
                populateAiVoiceOptions();
                showNotice(`Pocket TTS custom voice '${res.voice_id}' registered!`);
            } catch (err) {
                const msg = err?.message || "Could not upload custom .wav voice sample.";
                if (pocketStatusNoteEl && pocketStatusNoteTextEl) {
                    pocketStatusNoteTextEl.textContent = msg;
                    pocketStatusNoteEl.classList.remove("d-none");
                }
                showNotice(msg);
            } finally {
                pocketUploadBtn.disabled = false;
            }
        });
    }

    if (settingsModalEl && preferredLanguageSelectEl) {
        settingsModalEl.addEventListener("show.bs.modal", () => {
            preferredLanguageSelectEl.value = activePreferredLanguage;
            if (autoTranslateToggleEl) {
                autoTranslateToggleEl.checked = activeAutoTranslate;
            }
            if (autoReadToggleEl) {
                autoReadToggleEl.checked = activeAutoReadAi;
            }
            populateAiVoiceOptions();
            loadCustomVoices();
            loadPocketTtsVoices();
        });
        settingsModalEl.addEventListener("hidden.bs.modal", () => {
            stopPreviewAudio();
            if (isRecordingCustomSample) {
                clearCustomSample();
            }
            if (isRecordingPocketSample) {
                clearPocketSample();
            }
        });
    }

    if (settingsFormEl && preferredLanguageSelectEl) {
        settingsFormEl.addEventListener("submit", async (event) => {
            event.preventDefault();
            const previousLanguage = activePreferredLanguage;
            const chosenLanguage = preferredLanguageSelectEl.value;
            const chosenAutoTranslate = autoTranslateToggleEl
                ? Boolean(autoTranslateToggleEl.checked)
                : activeAutoTranslate;
            const chosenAutoRead = autoReadToggleEl
                ? Boolean(autoReadToggleEl.checked)
                : activeAutoReadAi;
            const chosenVoiceKey = aiVoiceSelectEl
                ? (aiVoiceSelectEl.value || "auto")
                : activeAiVoiceKey;
            if (saveSettingsBtn) saveSettingsBtn.disabled = true;

            try {
                const resp = await fetch("/settings/api/preferences", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        preferred_language: chosenLanguage,
                        auto_translate: chosenAutoTranslate,
                    }),
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    showNotice(data.error || "Could not save language preference.");
                    return;
                }
                if (data.user) {
                    currentUserProfile = data.user;
                }
                try {
                    localStorage.setItem("aic-auto-read-ai", chosenAutoRead ? "true" : "false");
                    localStorage.setItem("aic-ai-voice", chosenVoiceKey);
                } catch (err) {
                    // Ignore storage restrictions
                }
                if (chosenVoiceKey !== activeAiVoiceKey && activeTtsState !== "idle") {
                    stopSpeech();
                }
                if (!chosenAutoRead && activeTtsState !== "idle") {
                    stopSpeech();
                }
                clearAllTtsWarnings();
                syncLanguageUI(data.preferred_language, data.auto_translate, chosenAutoRead, chosenVoiceKey);
                renderCustomVoicesList();
                if (settingsModalEl && window.bootstrap) {
                    window.bootstrap.Modal.getInstance(settingsModalEl)?.hide();
                }
                showNotice(
                    `Settings saved: ${data.preferred_language} (Auto-translate ${data.auto_translate ? "On" : "Off"}, Auto-read ${chosenAutoRead ? "On" : "Off"})`
                );

                // Refresh active shared chat translations when language or auto-translate changes
                if (activeConversation?.is_shared) {
                    if (previousLanguage !== activePreferredLanguage) {
                        translationBatchGen += 1;
                        translationQueue = [];
                        await loadConversation(activeConversation.id, false);
                    } else {
                        refreshAllMessageTranslationsDisplay();
                        if (activeAutoTranslate && messagesListEl) {
                            messagesListEl.querySelectorAll(".aic-msg-row[data-message-id]").forEach((row) => {
                                if (row._messageData) enqueueTranslation(row._messageData);
                            });
                        }
                    }
                }
            } catch (err) {
                showNotice("Network error while saving language preference.");
            } finally {
                if (saveSettingsBtn) saveSettingsBtn.disabled = false;
            }
        });
    }

    // ----------------------------------------------------------------------
    // Navigation & Composer Event Bindings
    // ----------------------------------------------------------------------
    document.querySelectorAll("[data-new-chat], [data-action-card='new-chat']").forEach((btn) => {
        btn.addEventListener("click", async () => {
            try {
                const created = await createNewConversation(Boolean(chatView));
                if (!chatView && created?.id) {
                    window.location.href = `/chat/${created.id}`;
                }
            } catch (err) {
                showNotice(err?.message || "Unable to start a new chat.");
            }
        });
    });

    async function handleSidebarContainerClick(event) {
        const menuTrigger = event.target.closest("[data-conv-menu-trigger]");
        if (menuTrigger) {
            event.preventDefault();
            event.stopPropagation();
            const convId = menuTrigger.getAttribute("data-conv-menu-trigger");
            if (activeContextConvId && Number(activeContextConvId) === Number(convId) && convContextMenuEl && !convContextMenuEl.classList.contains("d-none")) {
                closeConvContextMenu();
            } else {
                openConvContextMenu(convId, menuTrigger);
            }
            return;
        }

        const link = event.target.closest("[data-recent-chat-link]");
        if (!link) return;

        if (!chatView || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) {
            return;
        }
        event.preventDefault();

        const chatId = link.getAttribute("data-chat-id");
        if (!chatId) return;

        closeConvContextMenu();
        activeShareToken = null;
        try {
            await loadConversation(chatId, true);
        } catch (err) {
            showNotice(err?.message || "Unable to open conversation.");
        }
    }

    if (recentChatsListEl) {
        recentChatsListEl.addEventListener("click", handleSidebarContainerClick);
    }
    if (pinnedChatsListEl) {
        pinnedChatsListEl.addEventListener("click", handleSidebarContainerClick);
    }

    if (convContextMenuEl) {
        convContextMenuEl.addEventListener("click", async (event) => {
            const btn = event.target.closest("[data-conv-action]");
            if (!btn || !activeContextConvId) return;
            const action = btn.getAttribute("data-conv-action");
            const convId = activeContextConvId;
            const conv = sidebarConversations.find((c) => Number(c.id) === Number(convId))
                || (activeConversation && Number(activeConversation.id) === Number(convId) ? activeConversation : null);
            closeConvContextMenu();
            if (!conv) return;

            if (action === "pin") {
                await updateConversationPreference(convId, { is_pinned: !conv.is_pinned });
            } else if (action === "favorite") {
                await updateConversationPreference(convId, { is_favorite: !conv.is_favorite });
            } else if (action === "move-folder") {
                openMoveToFolderModal(convId);
            } else if (action === "rename") {
                openRenameConversationModal(convId);
            } else if (action === "export") {
                openExportConversationModal(convId);
            } else if (action === "archive") {
                await archiveConversation(convId, !conv.is_archived);
            } else if (action === "trash") {
                await trashConversation(convId, !conv.is_trashed);
            } else if (action === "instructions") {
                openInstructionsModal(convId);
            } else if (action === "delete-permanent") {
                openPermanentDeleteModal(convId);
            }
        });
    }

    document.addEventListener("click", (event) => {
        if (
            convContextMenuEl &&
            !convContextMenuEl.classList.contains("d-none") &&
            !event.target.closest("#aicConvContextMenu") &&
            !event.target.closest("[data-conv-menu-trigger]")
        ) {
            closeConvContextMenu();
        }
    });

    if (headerPinBtnEl) {
        headerPinBtnEl.addEventListener("click", async () => {
            if (!activeConversation?.id) return;
            await updateConversationPreference(activeConversation.id, {
                is_pinned: !Boolean(activeConversation.is_pinned),
            });
        });
    }

    if (headerFavoriteBtnEl) {
        headerFavoriteBtnEl.addEventListener("click", async () => {
            if (!activeConversation?.id) return;
            await updateConversationPreference(activeConversation.id, {
                is_favorite: !Boolean(activeConversation.is_favorite),
            });
        });
    }

    if (headerArchiveBtnEl) {
        headerArchiveBtnEl.addEventListener("click", async () => {
            if (!activeConversation?.id) return;
            await archiveConversation(activeConversation.id, !Boolean(activeConversation.is_archived));
        });
    }

    if (headerTrashBtnEl) {
        headerTrashBtnEl.addEventListener("click", async () => {
            if (!activeConversation?.id) return;
            await trashConversation(activeConversation.id, !Boolean(activeConversation.is_trashed));
        });
    }

    if (headerRenameBtnEl) {
        headerRenameBtnEl.addEventListener("click", () => {
            if (!activeConversation?.id) return;
            openRenameConversationModal(activeConversation.id);
        });
    }

    if (headerExportBtnEl) {
        headerExportBtnEl.addEventListener("click", () => {
            if (!activeConversation?.id) return;
            openExportConversationModal(activeConversation.id);
        });
    }

    if (headerInstructionsBtnEl) {
        headerInstructionsBtnEl.addEventListener("click", () => {
            if (!activeConversation?.id) return;
            openInstructionsModal(activeConversation.id);
        });
    }

    if (instructionsActiveBadgeEl) {
        instructionsActiveBadgeEl.addEventListener("click", () => {
            if (!activeConversation?.id) return;
            openInstructionsModal(activeConversation.id);
        });
        instructionsActiveBadgeEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (activeConversation?.id) openInstructionsModal(activeConversation.id);
            }
        });
    }

    if (instructionsTextEl) {
        instructionsTextEl.addEventListener("input", () => {
            const count = instructionsTextEl.value.length;
            if (instructionsCharCountEl) {
                instructionsCharCountEl.textContent = `${count} / 2000`;
            }
            if (clearInstructionsBtnEl && !instructionsTextEl.readOnly) {
                clearInstructionsBtnEl.classList.toggle("d-none", !instructionsTextEl.value.trim());
            }
        });
    }

    if (instructionsPresetsListEl) {
        instructionsPresetsListEl.addEventListener("click", (event) => {
            const btn = event.target.closest(".aic-preset-btn");
            if (!btn || instructionsTextEl?.readOnly) return;
            const key = btn.getAttribute("data-preset");
            const text = AI_PRESETS[key] || "";
            if (instructionsTextEl) {
                instructionsTextEl.value = text;
                const count = text.length;
                if (instructionsCharCountEl) {
                    instructionsCharCountEl.textContent = `${count} / 2000`;
                }
                if (clearInstructionsBtnEl) {
                    clearInstructionsBtnEl.classList.remove("d-none");
                }
            }
            const allBtns = instructionsPresetsListEl.querySelectorAll(".aic-preset-btn");
            allBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        });
    }

    if (clearInstructionsBtnEl) {
        clearInstructionsBtnEl.addEventListener("click", clearInstructions);
    }

    if (resetInstructionsBtnEl) {
        resetInstructionsBtnEl.addEventListener("click", () => {
            if (instructionsTextEl) {
                instructionsTextEl.value = originalInstructionsText;
                const count = originalInstructionsText.length;
                if (instructionsCharCountEl) {
                    instructionsCharCountEl.textContent = `${count} / 2000`;
                }
                if (clearInstructionsBtnEl) {
                    clearInstructionsBtnEl.classList.toggle("d-none", !originalInstructionsText);
                }
            }
            const allBtns = instructionsPresetsListEl?.querySelectorAll(".aic-preset-btn") || [];
            allBtns.forEach((b) => {
                const key = b.getAttribute("data-preset");
                const text = AI_PRESETS[key] || "";
                b.classList.toggle("is-active", Boolean(text && text.trim() === originalInstructionsText.trim()));
            });
        });
    }

    if (saveInstructionsBtnEl) {
        saveInstructionsBtnEl.addEventListener("click", saveInstructions);
    }

    if (bannerRestoreArchiveBtnEl) {
        bannerRestoreArchiveBtnEl.addEventListener("click", async () => {
            if (!activeConversation?.id) return;
            await archiveConversation(activeConversation.id, false);
        });
    }

    if (bannerRestoreTrashBtnEl) {
        bannerRestoreTrashBtnEl.addEventListener("click", async () => {
            if (!activeConversation?.id) return;
            await trashConversation(activeConversation.id, false);
        });
    }

    if (bannerDeletePermanentBtnEl) {
        bannerDeletePermanentBtnEl.addEventListener("click", () => {
            if (!activeConversation?.id) return;
            openPermanentDeleteModal(activeConversation.id);
        });
    }

    if (confirmPermanentDeleteBtnEl) {
        confirmPermanentDeleteBtnEl.addEventListener("click", async () => {
            if (!pendingPermanentDeleteConvId) return;
            await permanentlyDeleteConversation(pendingPermanentDeleteConvId);
        });
    }

    if (exportConvModalEl) {
        exportConvModalEl.addEventListener("click", async (event) => {
            const btn = event.target.closest("[data-export-conv-format]");
            if (!btn || !pendingExportConvId) return;
            const fmt = btn.getAttribute("data-export-conv-format");
            await exportConversationFile(pendingExportConvId, fmt);
        });
    }

    if (chatFilterAllBtnEl) {
        chatFilterAllBtnEl.addEventListener("click", async () => {
            sidebarStatusFilter = "active";
            sidebarFavoritesOnly = false;
            await refreshSidebarData();
        });
    }

    if (chatFilterFavoritesBtnEl) {
        chatFilterFavoritesBtnEl.addEventListener("click", () => {
            sidebarFavoritesOnly = true;
            renderSidebarConversations();
        });
    }

    if (chatFilterArchivedBtnEl) {
        chatFilterArchivedBtnEl.addEventListener("click", async () => {
            sidebarStatusFilter = "archived";
            sidebarFavoritesOnly = false;
            sidebarFolderFilter = "";
            await refreshSidebarData();
        });
    }

    if (chatFilterTrashBtnEl) {
        chatFilterTrashBtnEl.addEventListener("click", async () => {
            sidebarStatusFilter = "trash";
            sidebarFavoritesOnly = false;
            sidebarFolderFilter = "";
            await refreshSidebarData();
        });
    }

    if (navSavedMessagesBtnEl) {
        navSavedMessagesBtnEl.addEventListener("click", () => {
            if (isSavedViewOpen()) {
                closeSavedMessagesView();
            } else {
                openSavedMessagesView();
            }
        });
    }

    if (chatFilterSavedBtnEl) {
        chatFilterSavedBtnEl.addEventListener("click", () => {
            if (isSavedViewOpen()) {
                closeSavedMessagesView();
            } else {
                openSavedMessagesView();
            }
        });
    }

    if (closeSavedViewBtnEl) {
        closeSavedViewBtnEl.addEventListener("click", closeSavedMessagesView);
    }

    if (savedSearchInputEl) {
        savedSearchInputEl.addEventListener("input", () => {
            const val = (savedSearchInputEl.value || "").trim();
            if (savedClearSearchBtnEl) {
                savedClearSearchBtnEl.classList.toggle("d-none", !val);
            }
            clearTimeout(activeSavedSearchTimer);
            activeSavedSearchTimer = setTimeout(() => {
                activeSavedOffset = 0;
                fetchSavedMessages(false);
            }, 250);
        });
    }

    if (savedClearSearchBtnEl) {
        savedClearSearchBtnEl.addEventListener("click", () => {
            if (savedSearchInputEl) savedSearchInputEl.value = "";
            savedClearSearchBtnEl.classList.add("d-none");
            activeSavedOffset = 0;
            fetchSavedMessages(false);
        });
    }

    if (savedRoleFilterEl) {
        savedRoleFilterEl.addEventListener("change", () => {
            activeSavedOffset = 0;
            fetchSavedMessages(false);
        });
    }

    if (savedNoteFilterEl) {
        savedNoteFilterEl.addEventListener("change", () => {
            activeSavedOffset = 0;
            fetchSavedMessages(false);
        });
    }

    if (savedSortSelectEl) {
        savedSortSelectEl.addEventListener("change", () => {
            activeSavedOffset = 0;
            fetchSavedMessages(false);
        });
    }

    if (savedLoadMoreBtnEl) {
        savedLoadMoreBtnEl.addEventListener("click", () => {
            if (activeSavedHasMore && !activeSavedLoading) {
                activeSavedOffset += activeSavedLimit;
                fetchSavedMessages(true);
            }
        });
    }

    if (savedNoteSaveBtnEl) {
        savedNoteSaveBtnEl.addEventListener("click", savePersonalNote);
    }

    if (savedNoteClearBtnEl) {
        savedNoteClearBtnEl.addEventListener("click", clearPersonalNote);
    }

    if (savedNoteInputEl) {
        savedNoteInputEl.addEventListener("input", () => {
            const count = savedNoteInputEl.value.length;
            if (savedNoteCharCountEl) {
                savedNoteCharCountEl.textContent = `${count} / 2000`;
            }
            if (savedNoteClearBtnEl) {
                savedNoteClearBtnEl.classList.toggle("d-none", !count);
            }
        });
    }

    if (sidebarFoldersListEl) {
        sidebarFoldersListEl.addEventListener("click", (event) => {
            const renameBtn = event.target.closest("[data-folder-rename]");
            if (renameBtn) {
                openFolderModal("rename", renameBtn.getAttribute("data-folder-rename"));
                return;
            }
            const delBtn = event.target.closest("[data-folder-delete]");
            if (delBtn) {
                openDeleteFolderModal(delBtn.getAttribute("data-folder-delete"));
                return;
            }
            const pill = event.target.closest("[data-folder-filter]");
            if (pill) {
                sidebarFolderFilter = pill.getAttribute("data-folder-filter") || "";
                renderSidebarFolders();
                renderSidebarConversations();
            }
        });
    }

    if (newFolderBtnEl) {
        newFolderBtnEl.addEventListener("click", () => {
            openFolderModal("create");
        });
    }

    if (renameConvFormEl) {
        renameConvFormEl.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!pendingRenameConvId) return;
            const newTitle = (renameConvInputEl?.value || "").trim();
            if (!newTitle) {
                if (renameConvErrorEl) {
                    renameConvErrorEl.textContent = "Conversation title cannot be empty.";
                    renameConvErrorEl.classList.remove("d-none");
                }
                return;
            }
            try {
                const res = await fetch(`/chat/api/conversations/${pendingRenameConvId}/rename`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                    },
                    body: JSON.stringify({ title: newTitle }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    if (renameConvErrorEl) {
                        renameConvErrorEl.textContent = data.error || "Could not rename conversation.";
                        renameConvErrorEl.classList.remove("d-none");
                    }
                    return;
                }
                const updated = data.conversation;
                if (updated) {
                    if (activeConversation && Number(activeConversation.id) === Number(updated.id)) {
                        activeConversation = { ...activeConversation, ...updated };
                        if (conversationTitleEl) conversationTitleEl.textContent = updated.title;
                        syncHeaderOrgUI(activeConversation);
                    }
                    upsertRecentChatItem(updated);
                }
                hideOrgModal(renameConvModalEl);
                showNotice("Conversation renamed.");
            } catch (err) {
                if (renameConvErrorEl) {
                    renameConvErrorEl.textContent = err?.message || "Could not rename conversation.";
                    renameConvErrorEl.classList.remove("d-none");
                }
            }
        });
    }

    if (folderFormEl) {
        folderFormEl.addEventListener("submit", async (event) => {
            event.preventDefault();
            const cleanName = (folderNameInputEl?.value || "").trim();
            if (!cleanName) {
                if (folderErrorEl) {
                    folderErrorEl.textContent = "Folder name cannot be empty.";
                    folderErrorEl.classList.remove("d-none");
                }
                return;
            }
            try {
                const isRename = pendingFolderModalMode === "rename" && pendingFolderTargetId;
                const url = isRename
                    ? `/chat/api/folders/${encodeURIComponent(pendingFolderTargetId)}`
                    : "/chat/api/folders";
                const method = isRename ? "PATCH" : "POST";
                const res = await fetch(url, {
                    method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: cleanName }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    if (folderErrorEl) {
                        folderErrorEl.textContent = data.error || "Could not save folder.";
                        folderErrorEl.classList.remove("d-none");
                    }
                    return;
                }
                if (data.folder) {
                    if (isRename) {
                        const targetIdx = sidebarFolders.findIndex((f) => f.id === data.folder.id);
                        if (targetIdx >= 0) sidebarFolders[targetIdx] = data.folder;
                        sidebarConversations.forEach((c) => {
                            if (c.folder_id === data.folder.id) c.folder_name = data.folder.name;
                        });
                    } else {
                        sidebarFolders.push(data.folder);
                    }
                    renderSidebarFolders();
                    renderSidebarConversations();
                }
                hideOrgModal(folderModalEl);
                showNotice(isRename ? "Folder renamed." : "Folder created.");
            } catch (err) {
                if (folderErrorEl) {
                    folderErrorEl.textContent = err?.message || "Could not save folder.";
                    folderErrorEl.classList.remove("d-none");
                }
            }
        });
    }

    if (confirmDeleteFolderBtnEl) {
        confirmDeleteFolderBtnEl.addEventListener("click", async () => {
            if (!pendingDeleteFolderId) return;
            try {
                const res = await fetch(`/chat/api/folders/${encodeURIComponent(pendingDeleteFolderId)}`, {
                    method: "DELETE",
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    if (deleteFolderErrorEl) {
                        deleteFolderErrorEl.textContent = data.error || "Could not delete folder.";
                        deleteFolderErrorEl.classList.remove("d-none");
                    }
                    return;
                }
                sidebarFolders = sidebarFolders.filter((f) => f.id !== pendingDeleteFolderId);
                sidebarConversations.forEach((c) => {
                    if (c.folder_id === pendingDeleteFolderId) {
                        c.folder_id = null;
                        c.folder_name = null;
                    }
                });
                if (sidebarFolderFilter === pendingDeleteFolderId) {
                    sidebarFolderFilter = "";
                }
                if (activeConversation && activeConversation.folder_id === pendingDeleteFolderId) {
                    activeConversation.folder_id = null;
                    activeConversation.folder_name = null;
                }
                renderSidebarFolders();
                renderSidebarConversations();
                hideOrgModal(deleteFolderModalEl);
                showNotice("Folder deleted. Conversations were preserved.");
            } catch (err) {
                if (deleteFolderErrorEl) {
                    deleteFolderErrorEl.textContent = err?.message || "Could not delete folder.";
                    deleteFolderErrorEl.classList.remove("d-none");
                }
            }
        });
    }

    if (moveFolderOptionsListEl) {
        moveFolderOptionsListEl.addEventListener("click", async (event) => {
            const btn = event.target.closest("[data-move-target-folder]");
            if (!btn || !pendingMoveConvId) return;
            const targetFolderId = btn.getAttribute("data-move-target-folder") || null;
            try {
                const res = await fetch(`/chat/api/conversations/${pendingMoveConvId}/folder`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...(activeShareToken ? { "X-Share-Token": activeShareToken } : {}),
                    },
                    body: JSON.stringify({
                        folder_id: targetFolderId,
                        ...(activeShareToken ? { share_token: activeShareToken } : {}),
                    }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                    if (moveFolderErrorEl) {
                        moveFolderErrorEl.textContent = data.error || "Could not move conversation.";
                        moveFolderErrorEl.classList.remove("d-none");
                    }
                    return;
                }
                if (data.conversation) {
                    if (activeConversation && Number(activeConversation.id) === Number(data.conversation.id)) {
                        activeConversation = { ...activeConversation, ...data.conversation };
                    }
                    upsertRecentChatItem(data.conversation);
                }
                await refreshSidebarData();
                hideOrgModal(moveFolderModalEl);
                showNotice(targetFolderId ? "Conversation moved to folder." : "Removed from folder.");
            } catch (err) {
                if (moveFolderErrorEl) {
                    moveFolderErrorEl.textContent = err?.message || "Could not move conversation.";
                    moveFolderErrorEl.classList.remove("d-none");
                }
            }
        });
    }

    if (sidebarSearchInputEl) {
        sidebarSearchInputEl.addEventListener("input", () => {
            if (sidebarSearchDebounceTimer) {
                window.clearTimeout(sidebarSearchDebounceTimer);
            }
            const val = sidebarSearchInputEl.value.trim();
            if (!val) {
                clearSidebarSearch();
                return;
            }
            if (sidebarClearSearchBtnEl) sidebarClearSearchBtnEl.classList.remove("d-none");
            sidebarSearchDebounceTimer = window.setTimeout(() => {
                runSidebarSearch(false);
            }, 180);
        });

        sidebarSearchInputEl.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                if (sidebarSearchDebounceTimer) window.clearTimeout(sidebarSearchDebounceTimer);
                runSidebarSearch(false);
            } else if (event.key === "Escape") {
                clearSidebarSearch();
            }
        });
    }

    if (sidebarClearSearchBtnEl) {
        sidebarClearSearchBtnEl.addEventListener("click", clearSidebarSearch);
    }
    if (sidebarSearchPanelClearEl) {
        sidebarSearchPanelClearEl.addEventListener("click", clearSidebarSearch);
    }
    if (sidebarSearchLoadMoreBtnEl) {
        sidebarSearchLoadMoreBtnEl.addEventListener("click", () => {
            if (sidebarSearchHasMore) runSidebarSearch(true);
        });
    }
    if (sidebarSearchResultsEl) {
        sidebarSearchResultsEl.addEventListener("click", async (event) => {
            const btn = event.target.closest("[data-search-result]");
            if (!btn) return;
            const cid = btn.getAttribute("data-conversation-id");
            const mid = btn.getAttribute("data-message-id");
            if (!cid) return;

            if (!chatView) {
                window.location.href = `/chat/${cid}${mid ? `?highlight=${encodeURIComponent(mid)}` : ""}`;
                return;
            }

            activeShareToken = null;
            try {
                await loadConversation(cid, true, mid ? Number(mid) : null);
            } catch (err) {
                showNotice(err?.message || "Unable to open search result.");
            }
        });
    }

    // ----------------------------------------------------------------------
    // Library — Generated Images Viewer, Collections, Favorites, Search, Filter & Sort
    // ----------------------------------------------------------------------
    const libraryGridEl = document.getElementById("aicLibraryGrid");
    const libraryPreviewModalEl = document.getElementById("aicLibraryPreviewModal");
    const overviewEl = document.getElementById("aicLibraryOverview");
    const collectionsBarEl = document.getElementById("aicLibraryCollectionsBar");
    const tagsBarEl = document.getElementById("aicLibraryTagsBar");
    const exportDropdownEl = document.getElementById("aicLibraryExportDropdown");
    if (overviewEl || collectionsBarEl || tagsBarEl || exportDropdownEl || (libraryGridEl && libraryPreviewModalEl)) {
        const modalImgEl = document.getElementById("aicLibraryModalImg");
        const modalPromptEl = document.getElementById("aicLibraryModalPrompt");
        const modalMetaEl = document.getElementById("aicLibraryModalMeta");
        const modalDownloadEl = document.getElementById("aicLibraryModalDownloadLink");
        const modalChatEl = document.getElementById("aicLibraryModalChatLink");
        const modalReuseBtn = document.getElementById("aicLibraryModalReuseBtn");
        const modalDetailsBtn = document.getElementById("aicLibraryModalDetailsBtn");
        const modalNoticeEl = document.getElementById("aicLibraryModalNotice");
        const modalNoticeTextEl = document.getElementById("aicLibraryModalNoticeText");
        const detailsModalEl = document.getElementById("aicLibraryDetailsModal");
        const detailsLoadingEl = document.getElementById("aicLibraryDetailsLoading");
        const detailsErrorEl = document.getElementById("aicLibraryDetailsError");
        const detailsErrorTextEl = document.getElementById("aicLibraryDetailsErrorText");
        const detailsContentEl = document.getElementById("aicLibraryDetailsContent");
        const detailsPromptEl = document.getElementById("aicLibraryDetailsPrompt");
        const detailsDimensionsEl = document.getElementById("aicLibraryDetailsDimensions");
        const detailsSizeEl = document.getElementById("aicLibraryDetailsSize");
        const detailsDateEl = document.getElementById("aicLibraryDetailsDate");
        const detailsFormatEl = document.getElementById("aicLibraryDetailsFormat");
        const detailsConvLinkEl = document.getElementById("aicLibraryDetailsConversation");
        const detailsModelEl = document.getElementById("aicLibraryDetailsModel");
        const detailsNoticeEl = document.getElementById("aicLibraryDetailsNotice");
        const detailsNoticeTextEl = document.getElementById("aicLibraryDetailsNoticeText");
        const detailsChatLinkEl = document.getElementById("aicLibraryDetailsChatLink");
        const detailsReuseBtn = document.getElementById("aicLibraryDetailsReuseBtn");
        const detailsDownloadLinkEl = document.getElementById("aicLibraryDetailsDownloadLink");
        const detailsTitleBadgeEl = document.getElementById("aicLibraryDetailsTitleBadge");
        const detailsEditAnnotBtn = document.getElementById("aicLibraryEditAnnotBtn");
        const detailsClearAnnotBtn = document.getElementById("aicLibraryClearAnnotBtn");
        const detailsAnnotViewEl = document.getElementById("aicLibraryDetailsAnnotView");
        const detailsDisplayTitleEl = document.getElementById("aicLibraryDetailsDisplayTitle");
        const detailsNoteEl = document.getElementById("aicLibraryDetailsNote");
        const detailsAnnotFormEl = document.getElementById("aicLibraryDetailsAnnotForm");
        const detailsTitleInputEl = document.getElementById("aicLibraryTitleInput");
        const detailsNoteInputEl = document.getElementById("aicLibraryNoteInput");
        const detailsAnnotCharHintEl = document.getElementById("aicLibraryAnnotCharHint");
        const detailsCancelAnnotBtn = document.getElementById("aicLibraryCancelAnnotBtn");
        const detailsSaveAnnotBtn = document.getElementById("aicLibrarySaveAnnotBtn");
        const detailsAnnotErrorEl = document.getElementById("aicLibraryAnnotError");
        const detailsAnnotErrorTextEl = document.getElementById("aicLibraryAnnotErrorText");
        const libraryNoticeEl = document.getElementById("aicLibraryNoticeBanner");
        const libraryNoticeTextEl = document.getElementById("aicLibraryNoticeText");
        const searchInputEl = document.getElementById("aicLibrarySearchInput");
        const clearSearchBtn = document.getElementById("aicLibraryClearSearchBtn");
        const favoritesFilterBtn = document.getElementById("aicLibraryFavoritesFilterBtn");
        const archivedFilterBtn = document.getElementById("aicLibraryArchivedFilterBtn");
        const archivedCountBadgeEl = document.getElementById("aicLibraryArchivedCountBadge");
        const convFilterEl = document.getElementById("aicLibraryConversationFilter");
        const sortSelectEl = document.getElementById("aicLibrarySortSelect");
        const countBadgeEl = document.getElementById("aicLibraryCountBadge");
        const noResultsEl = document.getElementById("aicLibraryNoResults");
        const resetFiltersBtn = document.getElementById("aicLibraryResetFiltersBtn");
        const selectedCountEl = document.getElementById("aicLibrarySelectedCount");
        const selectAllBtn = document.getElementById("aicLibrarySelectAllBtn");
        const clearSelectionBtn = document.getElementById("aicLibraryClearSelectionBtn");
        const downloadSelectedBtn = document.getElementById("aicLibraryDownloadSelectedBtn");
        const loadMoreWrapEl = document.getElementById("aicLibraryLoadMoreWrap");
        const loadMoreBtn = document.getElementById("aicLibraryLoadMoreBtn");
        const paginationStateEl = document.getElementById("aicLibraryPaginationState");
        const detailsArchivedBadgeEl = document.getElementById("aicLibraryDetailsArchivedBadge");
        const detailsArchiveBtn = document.getElementById("aicLibraryDetailsArchiveBtn");
        const detailsTagsListEl = document.getElementById("aicLibraryDetailsTagsList");
        const tagAddFormEl = document.getElementById("aicLibraryTagAddForm");
        const tagInputEl = document.getElementById("aicLibraryTagInput");
        const tagAddBtn = document.getElementById("aicLibraryTagAddBtn");
        const tagErrorEl = document.getElementById("aicLibraryTagError");
        const tagErrorTextEl = document.getElementById("aicLibraryTagErrorText");

        // Tags bar elements
        const tagsStateEl = document.getElementById("aicLibraryTagsState");
        const tagFilterEl = document.getElementById("aicLibraryTagFilter");
        const renameTagBtn = document.getElementById("aicRenameTagBtn");
        const deleteTagBtn = document.getElementById("aicDeleteTagBtn");
        const tagRenameRowEl = document.getElementById("aicTagRenameRow");
        const renameTagInputEl = document.getElementById("aicRenameTagInput");
        const saveRenameTagBtn = document.getElementById("aicSaveRenameTagBtn");
        const cancelRenameTagBtn = document.getElementById("aicCancelRenameTagBtn");
        const tagDeleteRowEl = document.getElementById("aicTagDeleteRow");
        const deleteTagPromptTextEl = document.getElementById("aicDeleteTagPromptText");
        const confirmDeleteTagBtn = document.getElementById("aicConfirmDeleteTagBtn");
        const cancelDeleteTagBtn = document.getElementById("aicCancelDeleteTagBtn");
        const tagBarErrorEl = document.getElementById("aicTagBarError");
        const tagBarErrorTextEl = document.getElementById("aicTagBarErrorText");

        // Overview & Stats elements
        const statsStateEl = document.getElementById("aicLibraryStatsState");
        const statTotalEl = document.getElementById("aicStatTotalImages");
        const statActiveEl = document.getElementById("aicStatActiveImages");
        const statArchivedEl = document.getElementById("aicStatArchivedImages");
        const statFavoritesEl = document.getElementById("aicStatFavorites");
        const statCollectionsEl = document.getElementById("aicStatCollections");
        const statTagsEl = document.getElementById("aicStatTags");
        const overviewTopTagsEl = document.getElementById("aicLibraryOverviewTopTags");
        const overviewMonthsEl = document.getElementById("aicLibraryOverviewMonths");
        const monthFilterBadgeEl = document.getElementById("aicLibraryMonthFilterBadge");

        // Duplicates, Similar & Compare elements
        const findDuplicatesBtn = document.getElementById("aicLibraryFindDuplicatesBtn");
        const duplicatesModalEl = document.getElementById("aicLibraryDuplicatesModal");
        const duplicatesSummaryEl = document.getElementById("aicLibraryDuplicatesSummary");
        const duplicatesLoadingEl = document.getElementById("aicLibraryDuplicatesLoading");
        const duplicatesErrorEl = document.getElementById("aicLibraryDuplicatesError");
        const duplicatesErrorTextEl = document.getElementById("aicLibraryDuplicatesErrorText");
        const duplicatesEmptyEl = document.getElementById("aicLibraryDuplicatesEmpty");
        const duplicatesListEl = document.getElementById("aicLibraryDuplicatesList");

        const findSimilarBtn = document.getElementById("aicLibraryFindSimilarBtn");
        const similarModalEl = document.getElementById("aicLibrarySimilarModal");
        const similarThresholdSelectEl = document.getElementById("aicLibrarySimilarThresholdSelect");
        const similarSummaryEl = document.getElementById("aicLibrarySimilarSummary");
        const similarLoadingEl = document.getElementById("aicLibrarySimilarLoading");
        const similarErrorEl = document.getElementById("aicLibrarySimilarError");
        const similarErrorTextEl = document.getElementById("aicLibrarySimilarErrorText");
        const similarEmptyEl = document.getElementById("aicLibrarySimilarEmpty");
        const similarListEl = document.getElementById("aicLibrarySimilarList");

        const compareBarEl = document.getElementById("aicLibraryCompareBar");
        const compareStatusTextEl = document.getElementById("aicLibraryCompareStatusText");
        const openCompareBtn = document.getElementById("aicLibraryOpenCompareBtn");
        const clearCompareBtn = document.getElementById("aicLibraryClearCompareBtn");
        const compareModalEl = document.getElementById("aicLibraryCompareModal");
        const compareSwapBtn = document.getElementById("aicLibraryCompareSwapBtn");
        const compareLoadingEl = document.getElementById("aicLibraryCompareLoading");
        const compareErrorEl = document.getElementById("aicLibraryCompareError");
        const compareErrorTextEl = document.getElementById("aicLibraryCompareErrorText");
        const compareGridEl = document.getElementById("aicLibraryCompareGrid");
        const comparePaneLeftEl = document.getElementById("aicComparePaneLeft");
        const comparePaneRightEl = document.getElementById("aicComparePaneRight");

        // Collections elements
        const collectionsStateEl = document.getElementById("aicLibraryCollectionsState");
        const colFilterEl = document.getElementById("aicLibraryCollectionFilter");
        const newColBtn = document.getElementById("aicNewCollectionBtn");
        const renameColBtn = document.getElementById("aicRenameCollectionBtn");
        const deleteColBtn = document.getElementById("aicDeleteCollectionBtn");
        const colCreateRowEl = document.getElementById("aicCollectionCreateRow");
        const newColInputEl = document.getElementById("aicNewCollectionInput");
        const createColConfirmBtn = document.getElementById("aicCreateCollectionConfirmBtn");
        const cancelColBtn = document.getElementById("aicCancelCollectionBtn");
        const colRenameRowEl = document.getElementById("aicCollectionRenameRow");
        const renameColInputEl = document.getElementById("aicRenameCollectionInput");
        const saveRenameColBtn = document.getElementById("aicSaveRenameCollectionBtn");
        const cancelRenameColBtn = document.getElementById("aicCancelRenameCollectionBtn");
        const colDeleteRowEl = document.getElementById("aicCollectionDeleteRow");
        const deleteColPromptTextEl = document.getElementById("aicDeleteCollectionPromptText");
        const confirmDeleteColBtn = document.getElementById("aicConfirmDeleteCollectionBtn");
        const cancelDeleteColBtn = document.getElementById("aicCancelDeleteCollectionBtn");
        const colErrorEl = document.getElementById("aicCollectionError");
        const colErrorTextEl = document.getElementById("aicCollectionErrorText");

        function getLibraryCards() {
            return libraryGridEl
                ? Array.from(libraryGridEl.querySelectorAll(".aic-library-card"))
                : [];
        }

        let favoritesOnlyFilter = false;
        let archivedOnlyFilter = false;
        let activeMonthFilter = "";
        let libraryStats = null;
        if (statsStateEl) {
            try {
                libraryStats = JSON.parse(statsStateEl.textContent || "null");
            } catch (err) {
                libraryStats = null;
            }
        }
        let compareTokens = [];
        let comparePairData = [null, null];
        let collectionsList = [];
        if (collectionsStateEl) {
            try {
                const parsedCols = JSON.parse(collectionsStateEl.textContent || "[]");
                if (Array.isArray(parsedCols)) collectionsList = parsedCols;
            } catch (err) {
                collectionsList = [];
            }
        }
        let tagsList = [];
        if (tagsStateEl) {
            try {
                const parsedTags = JSON.parse(tagsStateEl.textContent || "[]");
                if (Array.isArray(parsedTags)) tagsList = parsedTags;
            } catch (err) {
                tagsList = [];
            }
        }

        let libraryTotalCount = getLibraryCards().length;
        let libraryPageSize = 20;
        let libraryHasMore = false;
        let archivedCount = 0;
        let libraryConversations = [];
        if (paginationStateEl) {
            try {
                const parsedPage = JSON.parse(paginationStateEl.textContent || "{}");
                if (typeof parsedPage.total_count === "number") {
                    libraryTotalCount = parsedPage.total_count;
                }
                if (typeof parsedPage.page_size === "number" && parsedPage.page_size > 0) {
                    libraryPageSize = parsedPage.page_size;
                }
                if (typeof parsedPage.archived_count === "number") {
                    archivedCount = parsedPage.archived_count;
                }
                libraryHasMore = Boolean(parsedPage.has_more);
                if (Array.isArray(parsedPage.conversations)) {
                    libraryConversations = parsedPage.conversations;
                }
            } catch (err) {
                // Keep initial card defaults
            }
        }
        if (libraryConversations.length === 0) {
            const seenConvs = new Map();
            getLibraryCards().forEach((card) => {
                const cid = card.getAttribute("data-conversation-id") || "";
                const ctitle = card.getAttribute("data-conversation-title") || "Untitled Chat";
                if (cid && !seenConvs.has(cid)) {
                    seenConvs.set(cid, ctitle);
                }
            });
            libraryConversations = Array.from(seenConvs.entries()).map(([id, title]) => ({ id, title }));
        }

        let libraryFetchGen = 0;
        let isLoadingLibraryPage = false;
        let searchFetchTimer = null;
        const selectedTokensSet = new Set();

        function populateConversationFilter() {
            if (!convFilterEl) return;
            const prevValue = convFilterEl.value || "";
            convFilterEl.innerHTML = "";
            const allOpt = document.createElement("option");
            allOpt.value = "";
            allOpt.textContent = "All conversations";
            convFilterEl.appendChild(allOpt);

            const seenIds = new Set();
            libraryConversations.forEach((conv) => {
                const cid = String(conv.id ?? "");
                if (!cid || seenIds.has(cid)) return;
                seenIds.add(cid);
                const opt = document.createElement("option");
                opt.value = cid;
                opt.textContent = conv.title || "Untitled Chat";
                convFilterEl.appendChild(opt);
            });
            convFilterEl.value = prevValue && seenIds.has(prevValue) ? prevValue : "";
        }

        populateConversationFilter();

        function hideCollectionPanels() {
            if (colCreateRowEl) colCreateRowEl.classList.add("d-none");
            if (colRenameRowEl) colRenameRowEl.classList.add("d-none");
            if (colDeleteRowEl) colDeleteRowEl.classList.add("d-none");
            if (colErrorEl) colErrorEl.classList.add("d-none");
            if (colErrorTextEl) colErrorTextEl.textContent = "";
        }

        function showCollectionError(msg) {
            if (colErrorTextEl) colErrorTextEl.textContent = msg;
            if (colErrorEl) colErrorEl.classList.remove("d-none");
            showNotice(msg);
        }

        function getCardCollectionIds(card) {
            return (card?.getAttribute("data-collections") || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
        }

        function setCardCollectionIds(card, colIds) {
            const validIds = new Set(collectionsList.map((c) => c.id));
            const unique = Array.from(new Set(colIds.filter((id) => validIds.has(id))));
            card?.setAttribute("data-collections", unique.join(","));
            return unique;
        }

        function renderCardCollections(card) {
            if (!card) return;
            const token = card.getAttribute("data-image-token") || "";
            const colIds = setCardCollectionIds(card, getCardCollectionIds(card));
            const colMap = new Map(collectionsList.map((c) => [c.id, c]));

            const badgesWrap = card.querySelector("[data-card-collections]");
            if (badgesWrap) {
                badgesWrap.innerHTML = "";
                colIds.forEach((cid) => {
                    const col = colMap.get(cid);
                    if (!col) return;
                    const badge = document.createElement("span");
                    badge.className = "aic-library-col-badge";
                    const nameSpan = document.createElement("span");
                    nameSpan.textContent = col.name;

                    const removeBtn = document.createElement("button");
                    removeBtn.type = "button";
                    removeBtn.className = "aic-library-col-badge-remove";
                    removeBtn.setAttribute("data-collection-remove", "");
                    removeBtn.setAttribute("data-collection-id", col.id);
                    removeBtn.setAttribute("data-image-token", token);
                    removeBtn.setAttribute("aria-label", `Remove from ${col.name}`);
                    removeBtn.title = `Remove from ${col.name}`;
                    removeBtn.innerHTML = '<i class="bi bi-x" aria-hidden="true"></i>';

                    badge.appendChild(nameSpan);
                    badge.appendChild(removeBtn);
                    badgesWrap.appendChild(badge);
                });
            }

            const menuEl = card.querySelector("[data-library-col-menu]");
            if (menuEl) {
                menuEl.innerHTML = "";
                if (collectionsList.length === 0) {
                    const li = document.createElement("li");
                    const span = document.createElement("span");
                    span.className = "dropdown-item-text small text-muted-custom";
                    span.textContent = "Create a collection above first";
                    li.appendChild(span);
                    menuEl.appendChild(li);
                } else {
                    collectionsList.forEach((col) => {
                        const inCol = colIds.includes(col.id);
                        const li = document.createElement("li");
                        const itemBtn = document.createElement("button");
                        itemBtn.type = "button";
                        itemBtn.className = `dropdown-item${inCol ? " active" : ""}`;
                        itemBtn.setAttribute("data-collection-toggle-item", "");
                        itemBtn.setAttribute("data-collection-id", col.id);
                        itemBtn.setAttribute("data-image-token", token);

                        const labelSpan = document.createElement("span");
                        labelSpan.textContent = col.name;
                        itemBtn.appendChild(labelSpan);

                        if (inCol) {
                            const checkIcon = document.createElement("i");
                            checkIcon.className = "bi bi-check2";
                            checkIcon.setAttribute("aria-hidden", "true");
                            itemBtn.appendChild(checkIcon);
                        }
                        li.appendChild(itemBtn);
                        menuEl.appendChild(li);
                    });
                }
            }
        }

        function renderAllCollectionControls() {
            const prevSelection = colFilterEl ? colFilterEl.value : "";
            if (colFilterEl) {
                colFilterEl.innerHTML = "";
                const allOpt = document.createElement("option");
                allOpt.value = "";
                allOpt.textContent = "All collections";
                colFilterEl.appendChild(allOpt);

                collectionsList.forEach((col) => {
                    const opt = document.createElement("option");
                    opt.value = col.id;
                    opt.textContent = `${col.name} (${col.image_count ?? 0})`;
                    colFilterEl.appendChild(opt);
                });

                colFilterEl.value = collectionsList.some((c) => c.id === prevSelection)
                    ? prevSelection
                    : "";
            }

            const hasSelected = Boolean(colFilterEl?.value);
            if (renameColBtn) renameColBtn.classList.toggle("d-none", !hasSelected);
            if (deleteColBtn) deleteColBtn.classList.toggle("d-none", !hasSelected);
            if (!hasSelected) {
                if (colRenameRowEl) colRenameRowEl.classList.add("d-none");
                if (colDeleteRowEl) colDeleteRowEl.classList.add("d-none");
            }

            getLibraryCards().forEach((card) => renderCardCollections(card));
        }

        function hideTagPanels() {
            if (tagRenameRowEl) tagRenameRowEl.classList.add("d-none");
            if (tagDeleteRowEl) tagDeleteRowEl.classList.add("d-none");
            if (tagBarErrorEl) tagBarErrorEl.classList.add("d-none");
            if (tagBarErrorTextEl) tagBarErrorTextEl.textContent = "";
        }

        function showTagBarError(msg) {
            if (tagBarErrorTextEl) tagBarErrorTextEl.textContent = msg;
            if (tagBarErrorEl) tagBarErrorEl.classList.remove("d-none");
            showNotice(msg);
        }

        function getCardTagIds(card) {
            return (card?.getAttribute("data-tags") || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
        }

        function setCardTagIds(card, tagIds) {
            const validIds = new Set(tagsList.map((t) => t.id));
            const unique = Array.from(new Set(tagIds.filter((id) => validIds.has(id))));
            card?.setAttribute("data-tags", unique.join(","));
            return unique;
        }

        function renderCardTags(card) {
            if (!card) return;
            const tagIds = setCardTagIds(card, getCardTagIds(card));
            const tagMap = new Map(tagsList.map((t) => [t.id, t]));
            const wrap = card.querySelector("[data-card-tags]");
            if (!wrap) return;
            wrap.innerHTML = "";
            tagIds.forEach((tid) => {
                const tag = tagMap.get(tid);
                if (!tag) return;
                const pill = document.createElement("span");
                pill.className = "aic-library-tag-badge";
                pill.appendChild(makeIconElement("bi-tag"));
                const nameSpan = document.createElement("span");
                nameSpan.textContent = tag.name;
                pill.appendChild(nameSpan);
                wrap.appendChild(pill);
            });
        }

        function renderAllTagControls() {
            const prevSelection = tagFilterEl ? tagFilterEl.value : "";
            if (tagFilterEl) {
                tagFilterEl.innerHTML = "";
                const allOpt = document.createElement("option");
                allOpt.value = "";
                allOpt.textContent = "All tags";
                tagFilterEl.appendChild(allOpt);

                tagsList.forEach((tag) => {
                    const opt = document.createElement("option");
                    opt.value = tag.id;
                    opt.textContent = `${tag.name} (${tag.image_count ?? 0})`;
                    tagFilterEl.appendChild(opt);
                });

                tagFilterEl.value = tagsList.some((t) => t.id === prevSelection)
                    ? prevSelection
                    : "";
            }

            const hasSelected = Boolean(tagFilterEl?.value);
            if (renameTagBtn) renameTagBtn.classList.toggle("d-none", !hasSelected);
            if (deleteTagBtn) deleteTagBtn.classList.toggle("d-none", !hasSelected);
            if (!hasSelected) {
                if (tagRenameRowEl) tagRenameRowEl.classList.add("d-none");
                if (tagDeleteRowEl) tagDeleteRowEl.classList.add("d-none");
            }

            getLibraryCards().forEach((card) => renderCardTags(card));
        }

        function syncArchivedBadgeUI() {
            if (archivedCountBadgeEl) {
                archivedCountBadgeEl.textContent = String(archivedCount);
                archivedCountBadgeEl.classList.toggle("d-none", archivedCount <= 0);
            }
        }

        function setCardFavoriteState(card, favBtn, isFavorite) {
            const fav = Boolean(isFavorite);
            if (card) {
                card.setAttribute("data-favorited", fav ? "true" : "false");
            }
            if (favBtn) {
                favBtn.classList.toggle("is-favorited", fav);
                favBtn.setAttribute("aria-pressed", fav ? "true" : "false");
                const label = fav ? "Remove from favorites" : "Add to favorites";
                favBtn.setAttribute("aria-label", label);
                favBtn.title = label;
                favBtn.innerHTML = `<i class="bi ${fav ? "bi-star-fill" : "bi-star"}" aria-hidden="true"></i>`;
            }
        }

        function setLibraryViewDataset(el, img) {
            el.setAttribute("data-library-view", "");
            el.setAttribute("data-image-token", String(img.token || ""));
            el.setAttribute("data-image-url", img.image_url || "");
            el.setAttribute("data-download-url", img.download_url || img.image_url || "");
            el.setAttribute("data-download-filename", img.download_filename || "ai-circle-image.png");
            el.setAttribute("data-prompt", img.prompt || "");
            el.setAttribute("data-created-at", img.created_at || "");
            el.setAttribute("data-created-label", img.created_date_label || "");
            el.setAttribute("data-conversation-id", String(img.conversation_id ?? ""));
            el.setAttribute("data-conversation-url", img.conversation_url || "/");
            el.setAttribute("data-conversation-title", img.conversation_title || "Untitled Chat");
        }

        function makeIconElement(iconClass) {
            const icon = document.createElement("i");
            icon.className = `bi ${iconClass}`;
            icon.setAttribute("aria-hidden", "true");
            return icon;
        }

        function buildLibraryCardElement(img, origIndex = 0) {
            const token = String(img.token || "");
            const promptText = String(img.prompt || "");
            const customTitle = img.custom_title ? String(img.custom_title) : "";
            const personalNote = img.personal_note ? String(img.personal_note) : "";
            const displayTitle = customTitle || promptText;
            const convId = String(img.conversation_id ?? "");
            const convTitle = String(img.conversation_title || "Untitled Chat");
            const convUrl = String(img.conversation_url || "/");
            const createdAt = String(img.created_at || "");
            const createdLabel = String(img.created_date_label || "");
            const colIds = Array.isArray(img.collection_ids) ? img.collection_ids : [];
            const cardTags = Array.isArray(img.tags) ? img.tags : [];
            const isFav = Boolean(img.is_favorite);
            const isArchived = Boolean(img.is_archived);

            const card = document.createElement("article");
            card.className = `aic-library-card${isArchived ? " is-archived" : ""}`;
            card.setAttribute("role", "listitem");
            card.setAttribute("data-image-token", token);
            card.setAttribute("data-prompt", promptText);
            card.setAttribute("data-custom-title", customTitle);
            card.setAttribute("data-personal-note", personalNote);
            card.setAttribute("data-archived", isArchived ? "true" : "false");
            card.setAttribute("data-conversation-id", convId);
            card.setAttribute("data-conversation-title", convTitle);
            card.setAttribute("data-created-at", createdAt);
            card.setAttribute("data-favorited", isFav ? "true" : "false");
            card.setAttribute("data-collections", colIds.join(","));
            card.setAttribute("data-tags", cardTags.map((t) => t.id).filter(Boolean).join(","));
            card.setAttribute("data-orig-index", String(origIndex));

            // Thumbnail + selection checkbox + archived pill + favorite star
            const thumbWrap = document.createElement("div");
            thumbWrap.className = "aic-library-thumb-wrap";

            const selectLabel = document.createElement("label");
            selectLabel.className = "aic-library-select-label";
            selectLabel.title = "Select image";
            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.className = "form-check-input aic-library-select-checkbox";
            checkbox.setAttribute("data-library-select", "");
            checkbox.setAttribute("data-image-token", token);
            checkbox.setAttribute("aria-label", `Select image: ${promptText}`);
            checkbox.checked = selectedTokensSet.has(token);
            selectLabel.appendChild(checkbox);
            thumbWrap.appendChild(selectLabel);

            const archivedBadge = document.createElement("span");
            archivedBadge.className = `aic-library-archived-badge${isArchived ? "" : " d-none"}`;
            archivedBadge.setAttribute("data-card-archived-badge", "");
            archivedBadge.appendChild(makeIconElement("bi-archive-fill"));
            const archivedBadgeText = document.createElement("span");
            archivedBadgeText.textContent = "Archived";
            archivedBadge.appendChild(archivedBadgeText);
            thumbWrap.appendChild(archivedBadge);

            const thumbBtn = document.createElement("button");
            thumbBtn.type = "button";
            thumbBtn.className = "aic-library-thumb-btn";
            setLibraryViewDataset(thumbBtn, img);
            thumbBtn.setAttribute("aria-label", `View image: ${promptText}`);

            const thumbImg = document.createElement("img");
            thumbImg.src = img.image_url || "";
            thumbImg.className = "aic-library-thumb";
            thumbImg.setAttribute("loading", "lazy");
            thumbImg.alt = promptText;
            thumbBtn.appendChild(thumbImg);
            thumbWrap.appendChild(thumbBtn);

            const favBtn = document.createElement("button");
            favBtn.type = "button";
            favBtn.className = `aic-library-fav-btn${isFav ? " is-favorited" : ""}`;
            favBtn.setAttribute("data-library-favorite", "");
            favBtn.setAttribute("data-image-token", token);
            setCardFavoriteState(card, favBtn, isFav);
            thumbWrap.appendChild(favBtn);

            card.appendChild(thumbWrap);

            // Body
            const body = document.createElement("div");
            body.className = "aic-library-card-body";

            const promptEl = document.createElement("p");
            promptEl.className = "aic-library-prompt";
            promptEl.title = displayTitle;
            promptEl.textContent = displayTitle;
            promptEl.setAttribute("data-card-title", "");
            body.appendChild(promptEl);

            const metaEl = document.createElement("div");
            metaEl.className = "aic-library-meta";

            const dateEl = document.createElement("span");
            dateEl.className = "aic-library-date";
            dateEl.setAttribute("data-created-iso", createdAt);
            dateEl.appendChild(makeIconElement("bi-calendar3"));
            const dateTextSpan = document.createElement("span");
            dateTextSpan.textContent = createdLabel;
            dateEl.appendChild(dateTextSpan);
            metaEl.appendChild(dateEl);

            const convSpan = document.createElement("span");
            convSpan.className = "aic-library-conv-name";
            convSpan.title = convTitle;
            convSpan.textContent = convTitle;
            metaEl.appendChild(convSpan);
            body.appendChild(metaEl);

            const noteChipDiv = document.createElement("div");
            noteChipDiv.className = `aic-library-note-chip${personalNote ? "" : " d-none"}`;
            noteChipDiv.setAttribute("data-card-note-chip", "");
            noteChipDiv.appendChild(makeIconElement("bi-journal-text"));
            const noteChipSpan = document.createElement("span");
            noteChipSpan.setAttribute("data-card-note-text", "");
            noteChipSpan.textContent = personalNote;
            noteChipDiv.appendChild(noteChipSpan);
            body.appendChild(noteChipDiv);

            const cardColsDiv = document.createElement("div");
            cardColsDiv.className = "aic-library-card-collections";
            cardColsDiv.setAttribute("data-card-collections", "");
            body.appendChild(cardColsDiv);

            const cardTagsDiv = document.createElement("div");
            cardTagsDiv.className = "aic-library-card-tags";
            cardTagsDiv.setAttribute("data-card-tags", "");
            body.appendChild(cardTagsDiv);

            // Actions
            const actionsDiv = document.createElement("div");
            actionsDiv.className = "aic-library-card-actions";

            const viewBtn = document.createElement("button");
            viewBtn.type = "button";
            viewBtn.className = "aic-msg-action-btn aic-library-action-btn";
            setLibraryViewDataset(viewBtn, img);
            viewBtn.appendChild(makeIconElement("bi-arrows-fullscreen"));
            const viewSpan = document.createElement("span");
            viewSpan.textContent = "View";
            viewBtn.appendChild(viewSpan);
            actionsDiv.appendChild(viewBtn);

            const detailsBtn = document.createElement("button");
            detailsBtn.type = "button";
            detailsBtn.className = "aic-msg-action-btn aic-library-action-btn";
            detailsBtn.setAttribute("data-library-details", "");
            detailsBtn.setAttribute("data-image-token", token);
            detailsBtn.appendChild(makeIconElement("bi-info-circle"));
            const detailsSpan = document.createElement("span");
            detailsSpan.textContent = "Details";
            detailsBtn.appendChild(detailsSpan);
            actionsDiv.appendChild(detailsBtn);

            const isComparing = compareTokens.includes(token);
            const compareBtn = document.createElement("button");
            compareBtn.type = "button";
            compareBtn.className = `aic-msg-action-btn aic-library-action-btn${isComparing ? " is-active" : ""}`;
            compareBtn.setAttribute("data-library-compare", "");
            compareBtn.setAttribute("data-image-token", token);
            compareBtn.setAttribute("aria-pressed", isComparing ? "true" : "false");
            compareBtn.appendChild(makeIconElement("bi-columns-gap"));
            const compareSpan = document.createElement("span");
            compareSpan.textContent = isComparing ? "Selected" : "Compare";
            compareBtn.appendChild(compareSpan);
            actionsDiv.appendChild(compareBtn);

            const saveLink = document.createElement("a");
            saveLink.href = img.download_url || img.image_url || "#";
            saveLink.download = img.download_filename || "ai-circle-image.png";
            saveLink.className = "aic-msg-action-btn aic-library-action-btn text-decoration-none";
            saveLink.setAttribute("data-library-download", "");
            saveLink.appendChild(makeIconElement("bi-download"));
            const saveSpan = document.createElement("span");
            saveSpan.textContent = "Save Image";
            saveLink.appendChild(saveSpan);
            actionsDiv.appendChild(saveLink);

            const reuseBtn = document.createElement("button");
            reuseBtn.type = "button";
            reuseBtn.className = "aic-msg-action-btn aic-library-action-btn aic-library-reuse-btn";
            reuseBtn.setAttribute("data-library-reuse", "");
            reuseBtn.setAttribute("data-conversation-id", convId);
            reuseBtn.setAttribute("data-conversation-url", convUrl);
            reuseBtn.setAttribute("data-prompt", promptText);
            reuseBtn.appendChild(makeIconElement("bi-arrow-repeat"));
            const reuseSpan = document.createElement("span");
            reuseSpan.textContent = "Use Prompt Again";
            reuseBtn.appendChild(reuseSpan);
            actionsDiv.appendChild(reuseBtn);

            const colDropdown = document.createElement("div");
            colDropdown.className = "dropdown aic-library-col-dropdown";
            const colToggleBtn = document.createElement("button");
            colToggleBtn.type = "button";
            colToggleBtn.className = "aic-msg-action-btn aic-library-action-btn dropdown-toggle";
            colToggleBtn.setAttribute("data-bs-toggle", "dropdown");
            colToggleBtn.setAttribute("aria-expanded", "false");
            colToggleBtn.setAttribute("data-library-col-toggle", "");
            colToggleBtn.appendChild(makeIconElement("bi-folder-plus"));
            const colToggleSpan = document.createElement("span");
            colToggleSpan.textContent = "Collection";
            colToggleBtn.appendChild(colToggleSpan);
            colDropdown.appendChild(colToggleBtn);

            const colMenuUl = document.createElement("ul");
            colMenuUl.className = "dropdown-menu aic-dropdown-menu aic-library-col-menu";
            colMenuUl.setAttribute("data-library-col-menu", "");
            colDropdown.appendChild(colMenuUl);
            actionsDiv.appendChild(colDropdown);

            const archiveBtn = document.createElement("button");
            archiveBtn.type = "button";
            archiveBtn.className = "aic-msg-action-btn aic-library-action-btn";
            archiveBtn.setAttribute("data-library-archive", "");
            archiveBtn.setAttribute("data-image-token", token);
            archiveBtn.setAttribute("aria-pressed", isArchived ? "true" : "false");
            archiveBtn.appendChild(makeIconElement(isArchived ? "bi-arrow-counterclockwise" : "bi-archive"));
            const archiveSpan = document.createElement("span");
            archiveSpan.textContent = isArchived ? "Restore" : "Archive";
            archiveBtn.appendChild(archiveSpan);
            actionsDiv.appendChild(archiveBtn);

            const openChatLink = document.createElement("a");
            openChatLink.href = convUrl;
            openChatLink.className = "aic-msg-action-btn aic-library-action-btn text-decoration-none ms-auto";
            openChatLink.setAttribute("data-library-open-chat", "");
            openChatLink.appendChild(makeIconElement("bi-chat-left-text"));
            const openSpan = document.createElement("span");
            openSpan.textContent = "Open Chat";
            openChatLink.appendChild(openSpan);
            actionsDiv.appendChild(openChatLink);

            body.appendChild(actionsDiv);
            card.appendChild(body);
            return card;
        }

        function formatDatesInContainer(containerEl) {
            if (!containerEl) return;
            containerEl.querySelectorAll("[data-created-iso]").forEach((el) => {
                const iso = el.getAttribute("data-created-iso");
                if (!iso) return;
                const parsed = new Date(iso);
                if (!Number.isNaN(parsed.getTime())) {
                    const textEl = el.querySelector("span");
                    if (textEl) {
                        textEl.textContent = parsed.toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                        });
                    }
                }
            });
        }

        function syncLibraryCountAndPaginationUI() {
            const query = (searchInputEl?.value || "").trim();
            const selectedColId = colFilterEl?.value || "";
            if (clearSearchBtn) {
                clearSearchBtn.classList.toggle("d-none", !query);
            }
            if (renameColBtn) renameColBtn.classList.toggle("d-none", !selectedColId);
            if (deleteColBtn) deleteColBtn.classList.toggle("d-none", !selectedColId);

            if (!libraryGridEl) return;

            const visibleCards = getLibraryCards().filter((card) => !card.classList.contains("d-none"));
            const displayedCount = visibleCards.length;
            const totalCount = Math.max(displayedCount, libraryTotalCount);

            if (countBadgeEl) {
                countBadgeEl.textContent = `Showing ${displayedCount} of ${totalCount} ${totalCount === 1 ? "image" : "images"}`;
            }

            const hasNoMatches = displayedCount === 0;
            libraryGridEl.classList.toggle("d-none", hasNoMatches);
            if (noResultsEl) {
                noResultsEl.classList.toggle("d-none", !hasNoMatches);
            }

            const showLoadMore = Boolean(libraryHasMore && displayedCount > 0);
            if (loadMoreWrapEl) {
                loadMoreWrapEl.classList.toggle("d-none", !showLoadMore);
            }
            if (loadMoreBtn) {
                loadMoreBtn.disabled = !showLoadMore || isLoadingLibraryPage;
                const span = loadMoreBtn.querySelector("span");
                if (span && !isLoadingLibraryPage) {
                    span.textContent = "Load More";
                }
            }
        }

        function buildLibraryFilterParams(includePagination = true, offset = 0) {
            const params = new URLSearchParams();
            if (includePagination) {
                params.set("limit", String(libraryPageSize));
                params.set("offset", String(offset));
            }

            const query = (searchInputEl?.value || "").trim();
            const selectedConvId = convFilterEl?.value || "";
            const selectedColId = colFilterEl?.value || "";
            const selectedTagId = tagFilterEl?.value || "";
            const sortOrder = sortSelectEl?.value === "oldest" ? "oldest" : "newest";

            if (query) params.set("q", query);
            if (selectedConvId) params.set("conversation_id", selectedConvId);
            if (selectedColId) params.set("collection_id", selectedColId);
            if (selectedTagId) params.set("tag_id", selectedTagId);
            if (activeMonthFilter) params.set("month", activeMonthFilter);
            if (favoritesOnlyFilter) params.set("favorites", "1");
            params.set("archived", archivedOnlyFilter ? "archived" : "active");
            params.set("sort", sortOrder);
            return params;
        }

        function renderOverviewStats(stats) {
            if (!stats || typeof stats !== "object") return;
            libraryStats = stats;
            if (statTotalEl) statTotalEl.textContent = String(stats.total_images ?? 0);
            if (statActiveEl) statActiveEl.textContent = String(stats.active_images ?? 0);
            if (statArchivedEl) statArchivedEl.textContent = String(stats.archived_images ?? 0);
            if (statFavoritesEl) statFavoritesEl.textContent = String(stats.favorites_count ?? 0);
            if (statCollectionsEl) statCollectionsEl.textContent = String(stats.collections_count ?? 0);
            if (statTagsEl) statTagsEl.textContent = String(stats.tags_count ?? 0);

            if (overviewTopTagsEl) {
                overviewTopTagsEl.innerHTML = "";
                const topTags = Array.isArray(stats.top_tags) ? stats.top_tags : [];
                if (topTags.length === 0) {
                    const span = document.createElement("span");
                    span.className = "small text-muted-custom";
                    span.textContent = "No tags yet";
                    overviewTopTagsEl.appendChild(span);
                } else {
                    topTags.forEach((t) => {
                        const btn = document.createElement("button");
                        btn.type = "button";
                        btn.className = "aic-library-tag-badge aic-library-overview-pill";
                        btn.setAttribute("data-overview-tag-id", t.id);
                        const label = document.createElement("span");
                        label.textContent = `${t.name} (${t.count})`;
                        btn.appendChild(label);
                        overviewTopTagsEl.appendChild(btn);
                    });
                }
            }

            if (overviewMonthsEl) {
                overviewMonthsEl.innerHTML = "";
                const months = Array.isArray(stats.monthly_activity) ? stats.monthly_activity : [];
                if (months.length === 0) {
                    const span = document.createElement("span");
                    span.className = "small text-muted-custom";
                    span.textContent = "No activity yet";
                    overviewMonthsEl.appendChild(span);
                } else {
                    months.forEach((m) => {
                        const btn = document.createElement("button");
                        btn.type = "button";
                        btn.className = "aic-library-col-badge aic-library-overview-pill";
                        btn.setAttribute("data-overview-month", m.month);
                        const label = document.createElement("span");
                        label.textContent = `${m.label}: ${m.count}`;
                        btn.appendChild(label);
                        overviewMonthsEl.appendChild(btn);
                    });
                }
            }
        }

        function syncMonthBadgeUI() {
            if (!monthFilterBadgeEl) return;
            if (activeMonthFilter) {
                monthFilterBadgeEl.textContent = `Month: ${activeMonthFilter}`;
                monthFilterBadgeEl.classList.remove("d-none");
            } else {
                monthFilterBadgeEl.textContent = "";
                monthFilterBadgeEl.classList.add("d-none");
            }
        }

        async function refreshLibraryStats() {
            if (!overviewEl) return;
            try {
                const resp = await fetch("/api/library/stats");
                const data = await resp.json().catch(() => ({}));
                if (resp.ok && data.stats) {
                    renderOverviewStats(data.stats);
                }
            } catch (err) {
                // Keep existing stats cleanly
            }
        }

        async function fetchLibraryPage({ append = false } = {}) {
            if (!libraryGridEl) return;
            const currentCards = getLibraryCards();
            const offset = append ? currentCards.length : 0;
            const params = buildLibraryFilterParams(true, offset);

            const myGen = ++libraryFetchGen;
            if (append) {
                isLoadingLibraryPage = true;
                if (loadMoreBtn) {
                    loadMoreBtn.disabled = true;
                    const span = loadMoreBtn.querySelector("span");
                    if (span) span.textContent = "Loading...";
                }
            }

            try {
                const resp = await fetch(`/api/library/images?${params.toString()}`);
                const data = await resp.json().catch(() => ({}));
                if (myGen !== libraryFetchGen) return;
                if (!resp.ok) {
                    showNotice(data.error || "Could not load images.");
                    return;
                }

                const incomingImages = Array.isArray(data.images) ? data.images : [];
                if (Array.isArray(data.collections)) {
                    collectionsList = data.collections;
                }
                if (Array.isArray(data.tags)) {
                    tagsList = data.tags;
                }
                if (typeof data.archived_count === "number") {
                    archivedCount = data.archived_count;
                }
                if (data.stats) {
                    renderOverviewStats(data.stats);
                }
                if (Array.isArray(data.conversations)) {
                    libraryConversations = data.conversations;
                    populateConversationFilter();
                }

                libraryTotalCount = typeof data.total_count === "number"
                    ? data.total_count
                    : (append ? currentCards.length + incomingImages.length : incomingImages.length);
                libraryHasMore = Boolean(data.has_more);

                if (!append) {
                    const visibleTokens = new Set(incomingImages.map((img) => String(img.token || "")));
                    for (const tok of Array.from(selectedTokensSet)) {
                        if (!visibleTokens.has(tok)) {
                            selectedTokensSet.delete(tok);
                        }
                    }
                    libraryGridEl.innerHTML = "";
                    incomingImages.forEach((img, idx) => {
                        libraryGridEl.appendChild(buildLibraryCardElement(img, idx));
                    });
                } else {
                    const existingTokens = new Set(
                        getLibraryCards().map((c) => c.getAttribute("data-image-token") || "")
                    );
                    const startIdx = getLibraryCards().length;
                    incomingImages.forEach((img, idx) => {
                        const tok = String(img.token || "");
                        if (tok && !existingTokens.has(tok)) {
                            existingTokens.add(tok);
                            libraryGridEl.appendChild(buildLibraryCardElement(img, startIdx + idx));
                        }
                    });
                }

                formatDatesInContainer(libraryGridEl);
                renderAllCollectionControls();
                renderAllTagControls();
                syncArchivedBadgeUI();
                syncLibrarySelectionUI();
                syncCompareBarAndCardsUI();
            } catch (err) {
                if (myGen === libraryFetchGen) {
                    showNotice("Network error while loading images.");
                }
            } finally {
                if (append) {
                    isLoadingLibraryPage = false;
                }
                syncLibraryCountAndPaginationUI();
            }
        }

        function resetAndFetchLibraryPage() {
            if (searchFetchTimer) {
                window.clearTimeout(searchFetchTimer);
                searchFetchTimer = null;
            }
            fetchLibraryPage({ append: false });
        }

        renderAllCollectionControls();
        renderAllTagControls();
        syncArchivedBadgeUI();
        renderOverviewStats(libraryStats);
        syncMonthBadgeUI();
        formatDatesInContainer(libraryGridEl);
        syncLibraryCountAndPaginationUI();

        function getSelectedImageTokens() {
            const tokens = [];
            getLibraryCards().forEach((card) => {
                if (card.classList.contains("d-none")) return;
                const cb = card.querySelector("[data-library-select]");
                if (cb?.checked) {
                    const tok = cb.getAttribute("data-image-token") || card.getAttribute("data-image-token");
                    if (tok) tokens.push(tok);
                }
            });
            return tokens;
        }

        function syncLibrarySelectionUI() {
            let count = 0;
            getLibraryCards().forEach((card) => {
                const cb = card.querySelector("[data-library-select]");
                const tok = cb?.getAttribute("data-image-token") || card.getAttribute("data-image-token");
                const checked = Boolean(cb?.checked && !card.classList.contains("d-none"));
                if (tok) {
                    if (checked) selectedTokensSet.add(tok);
                    else selectedTokensSet.delete(tok);
                }
                card.classList.toggle("is-selected", checked);
                if (checked) count += 1;
            });
            if (selectedCountEl) {
                selectedCountEl.textContent = `${count} selected`;
            }
            if (downloadSelectedBtn) {
                downloadSelectedBtn.disabled = count === 0;
            }
            if (clearSelectionBtn) {
                clearSelectionBtn.disabled = count === 0;
            }
        }

        syncLibrarySelectionUI();

        if (selectAllBtn) {
            selectAllBtn.addEventListener("click", () => {
                getLibraryCards().forEach((card) => {
                    if (card.classList.contains("d-none")) return;
                    const cb = card.querySelector("[data-library-select]");
                    if (cb) {
                        cb.checked = true;
                        const tok = cb.getAttribute("data-image-token") || card.getAttribute("data-image-token");
                        if (tok) selectedTokensSet.add(tok);
                    }
                });
                syncLibrarySelectionUI();
            });
        }

        if (clearSelectionBtn) {
            clearSelectionBtn.addEventListener("click", () => {
                selectedTokensSet.clear();
                getLibraryCards().forEach((card) => {
                    const cb = card.querySelector("[data-library-select]");
                    if (cb) cb.checked = false;
                });
                syncLibrarySelectionUI();
            });
        }

        if (downloadSelectedBtn) {
            downloadSelectedBtn.addEventListener("click", async () => {
                const tokens = getSelectedImageTokens();
                if (tokens.length === 0) {
                    syncLibrarySelectionUI();
                    return;
                }
                const labelSpan = downloadSelectedBtn.querySelector("span");
                const origLabel = labelSpan ? labelSpan.textContent : "Download Selected";
                downloadSelectedBtn.disabled = true;
                if (labelSpan) labelSpan.textContent = "Preparing ZIP...";

                try {
                    const resp = await fetch("/api/library/images/download-zip", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ tokens }),
                    });
                    if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        showLibraryReuseNotice(errData.error || "Could not download selected images.");
                        return;
                    }
                    const zipBlob = await resp.blob();
                    const objUrl = URL.createObjectURL(zipBlob);
                    const tempLink = document.createElement("a");
                    tempLink.href = objUrl;
                    tempLink.download = "ai-circle-images.zip";
                    tempLink.style.display = "none";
                    document.body.appendChild(tempLink);
                    tempLink.click();
                    tempLink.remove();
                    window.setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
                    showNotice(`Downloaded ${tokens.length} ${tokens.length === 1 ? "image" : "images"} as ZIP.`);
                } catch (err) {
                    showLibraryReuseNotice("Network error while creating ZIP download.");
                } finally {
                    if (labelSpan) labelSpan.textContent = origLabel;
                    syncLibrarySelectionUI();
                }
            });
        }

        if (loadMoreBtn) {
            loadMoreBtn.addEventListener("click", () => {
                if (isLoadingLibraryPage || !libraryHasMore) return;
                fetchLibraryPage({ append: true });
            });
        }

        if (libraryGridEl) {
            libraryGridEl.addEventListener("change", (event) => {
                if (event.target.closest("[data-library-select]")) {
                    syncLibrarySelectionUI();
                }
            });
        }

        if (colFilterEl) {
            colFilterEl.addEventListener("change", () => {
                hideCollectionPanels();
                resetAndFetchLibraryPage();
            });
        }

        if (newColBtn) {
            newColBtn.addEventListener("click", () => {
                const wasOpen = colCreateRowEl && !colCreateRowEl.classList.contains("d-none");
                hideCollectionPanels();
                if (!wasOpen && colCreateRowEl) {
                    colCreateRowEl.classList.remove("d-none");
                    if (newColInputEl) {
                        newColInputEl.value = "";
                        newColInputEl.focus();
                    }
                }
            });
        }

        if (cancelColBtn) {
            cancelColBtn.addEventListener("click", hideCollectionPanels);
        }

        if (createColConfirmBtn) {
            createColConfirmBtn.addEventListener("click", async () => {
                const name = (newColInputEl?.value || "").trim();
                if (!name) {
                    showCollectionError("Please enter a collection name.");
                    return;
                }
                createColConfirmBtn.disabled = true;
                try {
                    const resp = await fetch("/api/library/collections", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name }),
                    });
                    const data = await resp.json().catch(() => ({}));
                    if (!resp.ok || !data.collection) {
                        showCollectionError(data.error || "Could not create collection.");
                        return;
                    }
                    collectionsList.unshift(data.collection);
                    hideCollectionPanels();
                    renderAllCollectionControls();
                    syncLibraryCountAndPaginationUI();
                    showNotice(`Collection "${data.collection.name}" created.`);
                } catch (err) {
                    showCollectionError("Network error while creating collection.");
                } finally {
                    createColConfirmBtn.disabled = false;
                }
            });
        }

        if (renameColBtn) {
            renameColBtn.addEventListener("click", () => {
                const selectedId = colFilterEl?.value;
                const col = collectionsList.find((c) => c.id === selectedId);
                if (!col) return;
                hideCollectionPanels();
                if (colRenameRowEl) colRenameRowEl.classList.remove("d-none");
                if (renameColInputEl) {
                    renameColInputEl.value = col.name;
                    renameColInputEl.focus();
                }
            });
        }

        if (cancelRenameColBtn) {
            cancelRenameColBtn.addEventListener("click", hideCollectionPanels);
        }

        if (saveRenameColBtn) {
            saveRenameColBtn.addEventListener("click", async () => {
                const selectedId = colFilterEl?.value;
                const newName = (renameColInputEl?.value || "").trim();
                if (!selectedId) return;
                if (!newName) {
                    showCollectionError("Collection name cannot be empty.");
                    return;
                }
                saveRenameColBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/library/collections/${encodeURIComponent(selectedId)}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name: newName }),
                    });
                    const data = await resp.json().catch(() => ({}));
                    if (!resp.ok || !data.collection) {
                        showCollectionError(data.error || "Could not rename collection.");
                        return;
                    }
                    collectionsList = collectionsList.map((c) =>
                        c.id === selectedId ? data.collection : c
                    );
                    hideCollectionPanels();
                    renderAllCollectionControls();
                    showNotice(`Collection renamed to "${data.collection.name}".`);
                } catch (err) {
                    showCollectionError("Network error while renaming collection.");
                } finally {
                    saveRenameColBtn.disabled = false;
                }
            });
        }

        if (deleteColBtn) {
            deleteColBtn.addEventListener("click", () => {
                const selectedId = colFilterEl?.value;
                const col = collectionsList.find((c) => c.id === selectedId);
                if (!col) return;
                hideCollectionPanels();
                if (deleteColPromptTextEl) {
                    deleteColPromptTextEl.textContent = `Delete collection "${col.name}"? Its images will remain in your Library.`;
                }
                if (colDeleteRowEl) colDeleteRowEl.classList.remove("d-none");
            });
        }

        if (cancelDeleteColBtn) {
            cancelDeleteColBtn.addEventListener("click", hideCollectionPanels);
        }

        if (confirmDeleteColBtn) {
            confirmDeleteColBtn.addEventListener("click", async () => {
                const selectedId = colFilterEl?.value;
                if (!selectedId) return;
                confirmDeleteColBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/library/collections/${encodeURIComponent(selectedId)}`, {
                        method: "DELETE",
                    });
                    const data = await resp.json().catch(() => ({}));
                    if (!resp.ok) {
                        showCollectionError(data.error || "Could not delete collection.");
                        return;
                    }
                    const wasFilteringDeletedCol = colFilterEl?.value === selectedId;
                    collectionsList = collectionsList.filter((c) => c.id !== selectedId);
                    getLibraryCards().forEach((card) => {
                        setCardCollectionIds(
                            card,
                            getCardCollectionIds(card).filter((id) => id !== selectedId)
                        );
                    });
                    if (colFilterEl) colFilterEl.value = "";
                    hideCollectionPanels();
                    renderAllCollectionControls();
                    if (wasFilteringDeletedCol) {
                        await fetchLibraryPage({ append: false });
                    } else {
                        syncLibraryCountAndPaginationUI();
                    }
                    showNotice("Collection deleted. All images remain safe in your Library.");
                } catch (err) {
                    showCollectionError("Network error while deleting collection.");
                } finally {
                    confirmDeleteColBtn.disabled = false;
                }
            });
        }

        if (searchInputEl) {
            searchInputEl.addEventListener("input", () => {
                const query = (searchInputEl.value || "").trim();
                if (clearSearchBtn) {
                    clearSearchBtn.classList.toggle("d-none", !query);
                }
                if (searchFetchTimer) window.clearTimeout(searchFetchTimer);
                searchFetchTimer = window.setTimeout(() => {
                    searchFetchTimer = null;
                    fetchLibraryPage({ append: false });
                }, 120);
            });
        }
        if (clearSearchBtn) {
            clearSearchBtn.addEventListener("click", () => {
                if (searchInputEl) searchInputEl.value = "";
                resetAndFetchLibraryPage();
                searchInputEl?.focus();
            });
        }
        if (favoritesFilterBtn) {
            favoritesFilterBtn.addEventListener("click", () => {
                favoritesOnlyFilter = !favoritesOnlyFilter;
                favoritesFilterBtn.classList.toggle("is-active", favoritesOnlyFilter);
                favoritesFilterBtn.setAttribute("aria-pressed", favoritesOnlyFilter ? "true" : "false");
                resetAndFetchLibraryPage();
            });
        }
        if (archivedFilterBtn) {
            archivedFilterBtn.addEventListener("click", () => {
                archivedOnlyFilter = !archivedOnlyFilter;
                archivedFilterBtn.classList.toggle("is-active", archivedOnlyFilter);
                archivedFilterBtn.setAttribute("aria-pressed", archivedOnlyFilter ? "true" : "false");
                resetAndFetchLibraryPage();
            });
        }
        if (tagFilterEl) {
            tagFilterEl.addEventListener("change", () => {
                hideTagPanels();
                resetAndFetchLibraryPage();
            });
        }
        if (renameTagBtn) {
            renameTagBtn.addEventListener("click", () => {
                const selectedId = tagFilterEl?.value;
                const tag = tagsList.find((t) => t.id === selectedId);
                if (!tag) return;
                hideTagPanels();
                if (tagRenameRowEl) tagRenameRowEl.classList.remove("d-none");
                if (renameTagInputEl) {
                    renameTagInputEl.value = tag.name;
                    renameTagInputEl.focus();
                }
            });
        }
        if (cancelRenameTagBtn) {
            cancelRenameTagBtn.addEventListener("click", hideTagPanels);
        }
        if (saveRenameTagBtn) {
            saveRenameTagBtn.addEventListener("click", async () => {
                const selectedId = tagFilterEl?.value;
                const newName = (renameTagInputEl?.value || "").trim();
                if (!selectedId) return;
                if (!newName) {
                    showTagBarError("Tag name cannot be empty.");
                    return;
                }
                saveRenameTagBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/library/tags/${encodeURIComponent(selectedId)}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ name: newName }),
                    });
                    const data = await resp.json().catch(() => ({}));
                    if (!resp.ok || !data.tag) {
                        showTagBarError(data.error || "Could not rename tag.");
                        return;
                    }
                    tagsList = tagsList.map((t) => (t.id === selectedId ? data.tag : t));
                    if (activeDetailsData && Array.isArray(activeDetailsData.tags)) {
                        activeDetailsData.tags = activeDetailsData.tags.map((t) =>
                            t.id === selectedId ? { ...t, name: data.tag.name } : t
                        );
                        renderDetailsTags(activeDetailsData.tags);
                    }
                    hideTagPanels();
                    renderAllTagControls();
                    showNotice(`Tag renamed to "${data.tag.name}".`);
                } catch (err) {
                    showTagBarError("Network error while renaming tag.");
                } finally {
                    saveRenameTagBtn.disabled = false;
                }
            });
        }
        if (deleteTagBtn) {
            deleteTagBtn.addEventListener("click", () => {
                const selectedId = tagFilterEl?.value;
                const tag = tagsList.find((t) => t.id === selectedId);
                if (!tag) return;
                hideTagPanels();
                if (deleteTagPromptTextEl) {
                    deleteTagPromptTextEl.textContent = `Delete tag "${tag.name}"? Its images will remain in your Library.`;
                }
                if (tagDeleteRowEl) tagDeleteRowEl.classList.remove("d-none");
            });
        }
        if (cancelDeleteTagBtn) {
            cancelDeleteTagBtn.addEventListener("click", hideTagPanels);
        }
        if (confirmDeleteTagBtn) {
            confirmDeleteTagBtn.addEventListener("click", async () => {
                const selectedId = tagFilterEl?.value;
                if (!selectedId) return;
                confirmDeleteTagBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/library/tags/${encodeURIComponent(selectedId)}`, {
                        method: "DELETE",
                    });
                    const data = await resp.json().catch(() => ({}));
                    if (!resp.ok) {
                        showTagBarError(data.error || "Could not delete tag.");
                        return;
                    }
                    const wasFilteringDeletedTag = tagFilterEl?.value === selectedId;
                    tagsList = tagsList.filter((t) => t.id !== selectedId);
                    getLibraryCards().forEach((card) => {
                        setCardTagIds(
                            card,
                            getCardTagIds(card).filter((id) => id !== selectedId)
                        );
                    });
                    if (tagFilterEl) tagFilterEl.value = "";
                    hideTagPanels();
                    renderAllTagControls();
                    if (wasFilteringDeletedTag) {
                        await fetchLibraryPage({ append: false });
                    } else {
                        syncLibraryCountAndPaginationUI();
                    }
                    showNotice("Tag deleted.");
                } catch (err) {
                    showTagBarError("Network error while deleting tag.");
                } finally {
                    confirmDeleteTagBtn.disabled = false;
                }
            });
        }
        if (convFilterEl) {
            convFilterEl.addEventListener("change", resetAndFetchLibraryPage);
        }
        if (sortSelectEl) {
            sortSelectEl.addEventListener("change", resetAndFetchLibraryPage);
        }
        if (resetFiltersBtn) {
            resetFiltersBtn.addEventListener("click", () => {
                if (searchInputEl) searchInputEl.value = "";
                if (convFilterEl) convFilterEl.value = "";
                if (colFilterEl) colFilterEl.value = "";
                if (tagFilterEl) tagFilterEl.value = "";
                favoritesOnlyFilter = false;
                archivedOnlyFilter = false;
                activeMonthFilter = "";
                syncMonthBadgeUI();
                if (favoritesFilterBtn) {
                    favoritesFilterBtn.classList.remove("is-active");
                    favoritesFilterBtn.setAttribute("aria-pressed", "false");
                }
                if (archivedFilterBtn) {
                    archivedFilterBtn.classList.remove("is-active");
                    archivedFilterBtn.setAttribute("aria-pressed", "false");
                }
                hideCollectionPanels();
                hideTagPanels();
                renderAllCollectionControls();
                renderAllTagControls();
                resetAndFetchLibraryPage();
                searchInputEl?.focus();
            });
        }

        if (overviewEl) {
            overviewEl.addEventListener("click", (event) => {
                const statBtn = event.target.closest("[data-overview-filter]");
                if (statBtn) {
                    const kind = statBtn.getAttribute("data-overview-filter");
                    if (kind === "collections") {
                        colFilterEl?.focus();
                        return;
                    }
                    if (kind === "tags") {
                        tagFilterEl?.focus();
                        return;
                    }
                    if (kind === "all" || kind === "active") {
                        if (searchInputEl) searchInputEl.value = "";
                        if (convFilterEl) convFilterEl.value = "";
                        if (colFilterEl) colFilterEl.value = "";
                        if (tagFilterEl) tagFilterEl.value = "";
                        favoritesOnlyFilter = false;
                        archivedOnlyFilter = false;
                        activeMonthFilter = "";
                    } else if (kind === "archived") {
                        archivedOnlyFilter = true;
                        favoritesOnlyFilter = false;
                    } else if (kind === "favorites") {
                        favoritesOnlyFilter = true;
                        archivedOnlyFilter = false;
                    }
                    syncMonthBadgeUI();
                    if (favoritesFilterBtn) {
                        favoritesFilterBtn.classList.toggle("is-active", favoritesOnlyFilter);
                        favoritesFilterBtn.setAttribute("aria-pressed", favoritesOnlyFilter ? "true" : "false");
                    }
                    if (archivedFilterBtn) {
                        archivedFilterBtn.classList.toggle("is-active", archivedOnlyFilter);
                        archivedFilterBtn.setAttribute("aria-pressed", archivedOnlyFilter ? "true" : "false");
                    }
                    resetAndFetchLibraryPage();
                    return;
                }

                const tagBtn = event.target.closest("[data-overview-tag-id]");
                if (tagBtn && tagFilterEl) {
                    const tid = tagBtn.getAttribute("data-overview-tag-id") || "";
                    tagFilterEl.value = tid;
                    hideTagPanels();
                    renderAllTagControls();
                    resetAndFetchLibraryPage();
                    return;
                }

                const monthBtn = event.target.closest("[data-overview-month]");
                if (monthBtn) {
                    const mVal = monthBtn.getAttribute("data-overview-month") || "";
                    activeMonthFilter = activeMonthFilter === mVal ? "" : mVal;
                    syncMonthBadgeUI();
                    resetAndFetchLibraryPage();
                }
            });
        }

        if (exportDropdownEl) {
            exportDropdownEl.addEventListener("click", async (event) => {
                const expBtn = event.target.closest("[data-library-export]");
                if (!expBtn || expBtn.disabled) return;
                const format = expBtn.getAttribute("data-export-format") || "json";
                const scope = expBtn.getAttribute("data-export-scope") || "filtered";
                const params = scope === "filtered"
                    ? buildLibraryFilterParams(false)
                    : new URLSearchParams({ sort: sortSelectEl?.value === "oldest" ? "oldest" : "newest" });
                params.set("format", format);
                params.set("scope", scope);

                expBtn.disabled = true;
                try {
                    const resp = await fetch(`/api/library/export?${params.toString()}`);
                    if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        showNotice(errData.error || "Could not export Library metadata.");
                        return;
                    }
                    const blob = await resp.blob();
                    const objUrl = URL.createObjectURL(blob);
                    const tempLink = document.createElement("a");
                    tempLink.href = objUrl;
                    tempLink.download = `ai-circle-library-export-${scope}.${format}`;
                    tempLink.style.display = "none";
                    document.body.appendChild(tempLink);
                    tempLink.click();
                    tempLink.remove();
                    window.setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
                    showNotice(`Exported library metadata as ${format.toUpperCase()}.`);
                } catch (err) {
                    showNotice("Network error while exporting library metadata.");
                } finally {
                    expBtn.disabled = false;
                }
            });
        }

        function clearLibraryReuseNotice() {
            if (libraryNoticeEl) libraryNoticeEl.classList.add("d-none");
            if (libraryNoticeTextEl) libraryNoticeTextEl.textContent = "";
            if (modalNoticeEl) modalNoticeEl.classList.add("d-none");
            if (modalNoticeTextEl) modalNoticeTextEl.textContent = "";
            if (detailsNoticeEl) detailsNoticeEl.classList.add("d-none");
            if (detailsNoticeTextEl) detailsNoticeTextEl.textContent = "";
        }

        function showLibraryReuseNotice(message, noticeScope = false) {
            if (noticeScope === "details" && detailsNoticeEl && detailsNoticeTextEl) {
                detailsNoticeTextEl.textContent = message;
                detailsNoticeEl.classList.remove("d-none");
            } else if ((noticeScope === true || noticeScope === "modal") && modalNoticeEl && modalNoticeTextEl) {
                modalNoticeTextEl.textContent = message;
                modalNoticeEl.classList.remove("d-none");
            } else if (libraryNoticeEl && libraryNoticeTextEl) {
                libraryNoticeTextEl.textContent = message;
                libraryNoticeEl.classList.remove("d-none");
            }
            showNotice(message);
        }

        async function handleReusePromptClick(trigger, fromModal = false) {
            if (!trigger || trigger.disabled) return;
            clearLibraryReuseNotice();

            const convId = (trigger.getAttribute("data-conversation-id") || "").trim();
            const convUrl = (trigger.getAttribute("data-conversation-url") || "").trim();
            const originalPrompt = trigger.getAttribute("data-prompt") ?? "";

            if (!convId || !convUrl) {
                showLibraryReuseNotice("The original conversation is unavailable.", fromModal);
                return;
            }

            trigger.disabled = true;
            try {
                const resp = await fetch(`/chat/api/conversations/${encodeURIComponent(convId)}`);
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok || !data.conversation) {
                    const msg =
                        data.error ||
                        "The original conversation is no longer available or you do not have permission to access it.";
                    showLibraryReuseNotice(msg, fromModal);
                    return;
                }
                if (data.conversation.can_send === false) {
                    showLibraryReuseNotice(
                        "This conversation is read-only, so you cannot reuse prompts to compose messages here.",
                        fromModal
                    );
                    return;
                }

                try {
                    sessionStorage.setItem(
                        "aic-reuse-prompt",
                        JSON.stringify({
                            conversationId: String(convId),
                            prompt: originalPrompt,
                        })
                    );
                } catch (err) {
                    // Ignore storage restrictions
                }

                window.location.href = convUrl;
            } catch (err) {
                showLibraryReuseNotice(
                    "Unable to verify the original conversation right now. Please try again.",
                    fromModal
                );
            } finally {
                trigger.disabled = false;
            }
        }

        async function updateImageCollectionMembership(card, colId, token, shouldAdd, triggerBtn) {
            if (!card || !colId || !token || triggerBtn?.disabled) return;
            if (triggerBtn) triggerBtn.disabled = true;
            try {
                const resp = await fetch(
                    `/api/library/collections/${encodeURIComponent(colId)}/images/${encodeURIComponent(token)}`,
                    { method: shouldAdd ? "POST" : "DELETE" }
                );
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    showNotice(data.error || "Could not update collection.");
                    return;
                }
                const currentIds = getCardCollectionIds(card);
                const nextIds = shouldAdd
                    ? [...currentIds, colId]
                    : currentIds.filter((id) => id !== colId);
                setCardCollectionIds(card, nextIds);
                collectionsList = collectionsList.map((c) =>
                    c.id === colId && typeof data.image_count === "number"
                        ? { ...c, image_count: data.image_count }
                        : c
                );
                renderAllCollectionControls();
                if (!shouldAdd && colFilterEl?.value === colId) {
                    await fetchLibraryPage({ append: false });
                } else {
                    syncLibraryCountAndPaginationUI();
                }
            } catch (err) {
                showNotice("Network error while updating collection.");
            } finally {
                if (triggerBtn) triggerBtn.disabled = false;
            }
        }

        let detailsFetchGen = 0;
        let activeDetailsData = null;

        function updateAnnotCharHint() {
            if (!detailsAnnotCharHintEl) return;
            const titleLen = (detailsTitleInputEl?.value || "").length;
            const noteLen = (detailsNoteInputEl?.value || "").length;
            detailsAnnotCharHintEl.textContent = `${titleLen}/120 title • ${noteLen}/1000 note`;
        }

        function setDetailsAnnotEditMode(editing) {
            if (detailsAnnotErrorEl) detailsAnnotErrorEl.classList.add("d-none");
            if (detailsAnnotErrorTextEl) detailsAnnotErrorTextEl.textContent = "";
            if (detailsAnnotViewEl) detailsAnnotViewEl.classList.toggle("d-none", editing);
            if (detailsAnnotFormEl) detailsAnnotFormEl.classList.toggle("d-none", !editing);
            if (editing) {
                updateAnnotCharHint();
                detailsTitleInputEl?.focus();
            }
        }

        function syncDetailsAnnotationUI(detailsObj) {
            if (!detailsObj) return;
            const customTitle = (detailsObj.custom_title || "").trim();
            const personalNote = (detailsObj.personal_note || "").trim();
            const displayTitle = customTitle || detailsObj.prompt || "";

            if (detailsDisplayTitleEl) detailsDisplayTitleEl.textContent = displayTitle;
            if (detailsTitleBadgeEl) detailsTitleBadgeEl.classList.toggle("d-none", !customTitle);
            if (detailsNoteEl) {
                detailsNoteEl.textContent = personalNote || "No personal note added yet.";
            }
            if (detailsClearAnnotBtn) {
                detailsClearAnnotBtn.classList.toggle("d-none", !customTitle && !personalNote);
            }
            if (detailsTitleInputEl) detailsTitleInputEl.value = customTitle;
            if (detailsNoteInputEl) detailsNoteInputEl.value = personalNote;
            updateAnnotCharHint();
        }

        function syncCardAnnotationUI(card, customTitle, personalNote) {
            if (!card) return;
            const cleanTitle = (customTitle || "").trim();
            const cleanNote = (personalNote || "").trim();
            const originalPrompt = card.getAttribute("data-prompt") || "";
            const displayTitle = cleanTitle || originalPrompt;

            card.setAttribute("data-custom-title", cleanTitle);
            card.setAttribute("data-personal-note", cleanNote);

            const titleEl = card.querySelector("[data-card-title]") || card.querySelector(".aic-library-prompt");
            if (titleEl) {
                titleEl.textContent = displayTitle;
                titleEl.title = displayTitle;
            }
            const noteChipEl = card.querySelector("[data-card-note-chip]");
            const noteTextEl = card.querySelector("[data-card-note-text]");
            if (noteTextEl) noteTextEl.textContent = cleanNote;
            if (noteChipEl) noteChipEl.classList.toggle("d-none", !cleanNote);
        }

        async function submitImageAnnotation(titleVal, noteVal) {
            if (!activeDetailsData?.token) return;
            const trimmedTitle = String(titleVal ?? "").trim();
            const trimmedNote = String(noteVal ?? "").trim();
            if (trimmedTitle.length > 120) {
                if (detailsAnnotErrorTextEl) detailsAnnotErrorTextEl.textContent = "Custom title must be 120 characters or fewer.";
                if (detailsAnnotErrorEl) detailsAnnotErrorEl.classList.remove("d-none");
                return;
            }
            if (trimmedNote.length > 1000) {
                if (detailsAnnotErrorTextEl) detailsAnnotErrorTextEl.textContent = "Personal note must be 1000 characters or fewer.";
                if (detailsAnnotErrorEl) detailsAnnotErrorEl.classList.remove("d-none");
                return;
            }

            if (detailsSaveAnnotBtn) detailsSaveAnnotBtn.disabled = true;
            if (detailsClearAnnotBtn) detailsClearAnnotBtn.disabled = true;
            if (detailsAnnotErrorEl) detailsAnnotErrorEl.classList.add("d-none");

            try {
                const resp = await fetch(`/api/library/images/${encodeURIComponent(activeDetailsData.token)}/annotation`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ title: titleVal ?? "", note: noteVal ?? "" }),
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok || !data.annotation) {
                    if (detailsAnnotErrorTextEl) {
                        detailsAnnotErrorTextEl.textContent = data.error || "Could not save title and note.";
                    }
                    if (detailsAnnotErrorEl) detailsAnnotErrorEl.classList.remove("d-none");
                    return;
                }

                const ann = data.annotation;
                activeDetailsData = {
                    ...activeDetailsData,
                    custom_title: ann.custom_title,
                    personal_note: ann.personal_note,
                    display_title: ann.display_title,
                };
                syncDetailsAnnotationUI(activeDetailsData);
                setDetailsAnnotEditMode(false);

                const matchingCard = getLibraryCards().find(
                    (c) => c.getAttribute("data-image-token") === ann.token
                );
                syncCardAnnotationUI(matchingCard, ann.custom_title, ann.personal_note);

                if (searchInputEl?.value.trim()) {
                    await fetchLibraryPage({ append: false });
                }
                showNotice(
                    ann.custom_title || ann.personal_note
                        ? "Saved custom title and personal note."
                        : "Cleared custom title and personal note."
                );
            } catch (err) {
                if (detailsAnnotErrorTextEl) {
                    detailsAnnotErrorTextEl.textContent = "Network error while saving title and note.";
                }
                if (detailsAnnotErrorEl) detailsAnnotErrorEl.classList.remove("d-none");
            } finally {
                if (detailsSaveAnnotBtn) detailsSaveAnnotBtn.disabled = false;
                if (detailsClearAnnotBtn) detailsClearAnnotBtn.disabled = false;
            }
        }

        function syncDetailsArchiveUI(isArchived, token) {
            const archived = Boolean(isArchived);
            if (detailsArchivedBadgeEl) {
                detailsArchivedBadgeEl.classList.toggle("d-none", !archived);
            }
            if (detailsArchiveBtn) {
                detailsArchiveBtn.setAttribute("data-image-token", String(token || ""));
                detailsArchiveBtn.setAttribute("aria-pressed", archived ? "true" : "false");
                detailsArchiveBtn.innerHTML = archived
                    ? '<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i><span>Restore</span>'
                    : '<i class="bi bi-archive" aria-hidden="true"></i><span>Archive</span>';
            }
        }

        function renderDetailsTags(tags) {
            if (!detailsTagsListEl) return;
            detailsTagsListEl.innerHTML = "";
            const list = Array.isArray(tags) ? tags : [];
            if (list.length === 0) {
                const emptySpan = document.createElement("span");
                emptySpan.className = "small text-muted-custom";
                emptySpan.textContent = "No tags added yet.";
                detailsTagsListEl.appendChild(emptySpan);
                return;
            }
            list.forEach((tag) => {
                const pill = document.createElement("span");
                pill.className = "aic-library-tag-badge";
                const nameSpan = document.createElement("span");
                nameSpan.textContent = tag.name;
                pill.appendChild(nameSpan);

                const remBtn = document.createElement("button");
                remBtn.type = "button";
                remBtn.className = "aic-library-tag-badge-remove";
                remBtn.setAttribute("data-details-tag-remove", "");
                remBtn.setAttribute("data-tag-id", tag.id);
                remBtn.setAttribute("aria-label", `Remove tag ${tag.name}`);
                remBtn.innerHTML = '<i class="bi bi-x" aria-hidden="true"></i>';
                pill.appendChild(remBtn);
                detailsTagsListEl.appendChild(pill);
            });
        }

        async function setImageArchive(token, shouldArchive, triggerBtn) {
            const cleanToken = String(token || "").trim();
            if (!cleanToken || triggerBtn?.disabled) return;
            if (triggerBtn) triggerBtn.disabled = true;
            try {
                const resp = await fetch(`/api/library/images/${encodeURIComponent(cleanToken)}/archive`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ archived: Boolean(shouldArchive) }),
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    showNotice(data.error || "Could not update archive status.");
                    return;
                }
                if (typeof data.archived_count === "number") {
                    archivedCount = data.archived_count;
                    syncArchivedBadgeUI();
                }
                if (activeDetailsData && activeDetailsData.token === cleanToken) {
                    activeDetailsData.is_archived = Boolean(data.is_archived);
                    syncDetailsArchiveUI(activeDetailsData.is_archived, cleanToken);
                }
                await fetchLibraryPage({ append: false });
                showNotice(
                    data.is_archived
                        ? "Image archived. View or restore it anytime under Archived."
                        : "Image restored to your main Library."
                );
            } catch (err) {
                showNotice("Network error while updating archive status.");
            } finally {
                if (triggerBtn) triggerBtn.disabled = false;
            }
        }

        async function addTagToActiveDetails(tagName) {
            if (!activeDetailsData?.token) return;
            const clean = String(tagName || "").trim();
            if (tagErrorEl) tagErrorEl.classList.add("d-none");
            if (!clean) {
                if (tagErrorTextEl) tagErrorTextEl.textContent = "Please enter a tag name.";
                if (tagErrorEl) tagErrorEl.classList.remove("d-none");
                return;
            }
            if (clean.length > 40) {
                if (tagErrorTextEl) tagErrorTextEl.textContent = "Tag name must be 40 characters or fewer.";
                if (tagErrorEl) tagErrorEl.classList.remove("d-none");
                return;
            }
            if (tagAddBtn) tagAddBtn.disabled = true;
            try {
                const resp = await fetch(`/api/library/images/${encodeURIComponent(activeDetailsData.token)}/tags`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: clean }),
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    if (tagErrorTextEl) tagErrorTextEl.textContent = data.error || "Could not add tag.";
                    if (tagErrorEl) tagErrorEl.classList.remove("d-none");
                    return;
                }
                if (Array.isArray(data.all_tags)) tagsList = data.all_tags;
                activeDetailsData.tags = Array.isArray(data.tags) ? data.tags : [];
                renderDetailsTags(activeDetailsData.tags);
                if (tagInputEl) tagInputEl.value = "";
                const matchingCard = getLibraryCards().find((c) => c.getAttribute("data-image-token") === activeDetailsData.token);
                if (matchingCard) {
                    setCardTagIds(matchingCard, activeDetailsData.tags.map((t) => t.id));
                }
                renderAllTagControls();
                showNotice(`Added tag "${data.tag?.name || clean}".`);
            } catch (err) {
                if (tagErrorTextEl) tagErrorTextEl.textContent = "Network error while adding tag.";
                if (tagErrorEl) tagErrorEl.classList.remove("d-none");
            } finally {
                if (tagAddBtn) tagAddBtn.disabled = false;
            }
        }

        async function removeTagFromActiveDetails(tagId, triggerBtn) {
            if (!activeDetailsData?.token || !tagId) return;
            if (triggerBtn) triggerBtn.disabled = true;
            if (tagErrorEl) tagErrorEl.classList.add("d-none");
            try {
                const resp = await fetch(
                    `/api/library/images/${encodeURIComponent(activeDetailsData.token)}/tags/${encodeURIComponent(tagId)}`,
                    { method: "DELETE" }
                );
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                    if (tagErrorTextEl) tagErrorTextEl.textContent = data.error || "Could not remove tag.";
                    if (tagErrorEl) tagErrorEl.classList.remove("d-none");
                    return;
                }
                if (Array.isArray(data.all_tags)) tagsList = data.all_tags;
                activeDetailsData.tags = Array.isArray(data.tags) ? data.tags : [];
                renderDetailsTags(activeDetailsData.tags);
                const matchingCard = getLibraryCards().find((c) => c.getAttribute("data-image-token") === activeDetailsData.token);
                if (matchingCard) {
                    setCardTagIds(matchingCard, activeDetailsData.tags.map((t) => t.id));
                }
                renderAllTagControls();
                if (tagFilterEl?.value === tagId || searchInputEl?.value.trim()) {
                    await fetchLibraryPage({ append: false });
                }
                showNotice("Tag removed from image.");
            } catch (err) {
                if (tagErrorTextEl) tagErrorTextEl.textContent = "Network error while removing tag.";
                if (tagErrorEl) tagErrorEl.classList.remove("d-none");
            } finally {
                if (triggerBtn) triggerBtn.disabled = false;
            }
        }

        async function openLibraryImageDetails(token) {
            const cleanToken = String(token || "").trim();
            if (!cleanToken || !detailsModalEl) return;

            if (libraryPreviewModalEl && window.bootstrap?.Modal) {
                const previewInst = window.bootstrap.Modal.getInstance(libraryPreviewModalEl);
                if (previewInst) previewInst.hide();
            }

            clearLibraryReuseNotice();
            setDetailsAnnotEditMode(false);
            activeDetailsData = null;
            if (detailsLoadingEl) detailsLoadingEl.classList.remove("d-none");
            if (detailsErrorEl) detailsErrorEl.classList.add("d-none");
            if (detailsErrorTextEl) detailsErrorTextEl.textContent = "";
            if (detailsContentEl) detailsContentEl.classList.add("d-none");

            if (window.bootstrap?.Modal) {
                window.bootstrap.Modal.getOrCreateInstance(detailsModalEl).show();
            } else {
                detailsModalEl.classList.add("show");
                detailsModalEl.setAttribute("aria-hidden", "false");
            }

            const myGen = ++detailsFetchGen;
            try {
                const resp = await fetch(`/api/library/images/${encodeURIComponent(cleanToken)}/details`);
                const data = await resp.json().catch(() => ({}));
                if (myGen !== detailsFetchGen) return;

                if (detailsLoadingEl) detailsLoadingEl.classList.add("d-none");
                if (!resp.ok || !data.details) {
                    if (detailsErrorTextEl) {
                        detailsErrorTextEl.textContent = data.error || "Could not load image details.";
                    }
                    if (detailsErrorEl) detailsErrorEl.classList.remove("d-none");
                    return;
                }

                const d = data.details;
                activeDetailsData = d;
                syncDetailsAnnotationUI(d);
                syncDetailsArchiveUI(d.is_archived, d.token);
                renderDetailsTags(d.tags);
                if (tagErrorEl) tagErrorEl.classList.add("d-none");
                if (tagInputEl) tagInputEl.value = "";
                let createdText = d.created_date_label || "Unavailable";
                if (d.created_at) {
                    const parsed = new Date(d.created_at);
                    if (!Number.isNaN(parsed.getTime())) {
                        createdText = parsed.toLocaleString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                        });
                    }
                }

                const dimsText = d.dimensions_label || (d.width && d.height ? `${d.width} \u00d7 ${d.height} px` : "Unavailable");
                const sizeText = d.size_bytes != null
                    ? `${d.file_size_label || ""} (${Number(d.size_bytes).toLocaleString()} bytes)`.trim()
                    : (d.file_size_label || "Unavailable");

                if (detailsPromptEl) detailsPromptEl.textContent = d.prompt || "";
                if (detailsDimensionsEl) detailsDimensionsEl.textContent = dimsText;
                if (detailsSizeEl) detailsSizeEl.textContent = sizeText;
                if (detailsDateEl) detailsDateEl.textContent = createdText;
                if (detailsFormatEl) detailsFormatEl.textContent = d.format_label || "Unavailable";
                if (detailsConvLinkEl) {
                    detailsConvLinkEl.textContent = d.conversation_title || "Untitled Chat";
                    detailsConvLinkEl.href = d.conversation_url || "#";
                }
                if (detailsModelEl) detailsModelEl.textContent = d.model_used || "AI Image";
                if (detailsChatLinkEl) detailsChatLinkEl.href = d.conversation_url || "#";
                if (detailsDownloadLinkEl) {
                    detailsDownloadLinkEl.href = d.download_url || d.image_url || "#";
                    detailsDownloadLinkEl.download = d.download_filename || "ai-circle-image.png";
                }
                if (detailsReuseBtn) {
                    detailsReuseBtn.setAttribute("data-conversation-id", String(d.conversation_id ?? ""));
                    detailsReuseBtn.setAttribute("data-conversation-url", d.conversation_url || "/");
                    detailsReuseBtn.setAttribute("data-prompt", d.prompt || "");
                }

                if (detailsContentEl) detailsContentEl.classList.remove("d-none");
            } catch (err) {
                if (myGen !== detailsFetchGen) return;
                if (detailsLoadingEl) detailsLoadingEl.classList.add("d-none");
                if (detailsErrorTextEl) {
                    detailsErrorTextEl.textContent = "Network error while loading image details.";
                }
                if (detailsErrorEl) detailsErrorEl.classList.remove("d-none");
            }
        }

        if (modalReuseBtn) {
            modalReuseBtn.addEventListener("click", () => handleReusePromptClick(modalReuseBtn, "modal"));
        }
        if (detailsReuseBtn) {
            detailsReuseBtn.addEventListener("click", () => handleReusePromptClick(detailsReuseBtn, "details"));
        }
        if (modalDetailsBtn) {
            modalDetailsBtn.addEventListener("click", () => {
                const token = modalDetailsBtn.getAttribute("data-image-token") || "";
                if (token) openLibraryImageDetails(token);
            });
        }
        if (detailsEditAnnotBtn) {
            detailsEditAnnotBtn.addEventListener("click", () => setDetailsAnnotEditMode(true));
        }
        if (detailsCancelAnnotBtn) {
            detailsCancelAnnotBtn.addEventListener("click", () => {
                if (activeDetailsData) syncDetailsAnnotationUI(activeDetailsData);
                setDetailsAnnotEditMode(false);
            });
        }
        if (detailsTitleInputEl) {
            detailsTitleInputEl.addEventListener("input", updateAnnotCharHint);
        }
        if (detailsNoteInputEl) {
            detailsNoteInputEl.addEventListener("input", updateAnnotCharHint);
        }
        if (detailsAnnotFormEl) {
            detailsAnnotFormEl.addEventListener("submit", async (event) => {
                event.preventDefault();
                await submitImageAnnotation(
                    detailsTitleInputEl?.value || "",
                    detailsNoteInputEl?.value || ""
                );
            });
        }
        if (detailsClearAnnotBtn) {
            detailsClearAnnotBtn.addEventListener("click", async () => {
                await submitImageAnnotation("", "");
            });
        }
        if (detailsArchiveBtn) {
            detailsArchiveBtn.addEventListener("click", async () => {
                const tok = detailsArchiveBtn.getAttribute("data-image-token") || activeDetailsData?.token;
                if (!tok) return;
                const isArchived = Boolean(activeDetailsData?.is_archived);
                await setImageArchive(tok, !isArchived, detailsArchiveBtn);
            });
        }
        if (tagAddFormEl) {
            tagAddFormEl.addEventListener("submit", async (event) => {
                event.preventDefault();
                await addTagToActiveDetails(tagInputEl?.value || "");
            });
        }
        if (detailsTagsListEl) {
            detailsTagsListEl.addEventListener("click", async (event) => {
                const remBtn = event.target.closest("[data-details-tag-remove]");
                if (!remBtn) return;
                const tid = remBtn.getAttribute("data-tag-id");
                await removeTagFromActiveDetails(tid, remBtn);
            });
        }

        function hideModalIfOpen(el) {
            if (!el) return;
            if (window.bootstrap?.Modal) {
                const inst = window.bootstrap.Modal.getInstance(el);
                if (inst) inst.hide();
            } else {
                el.classList.remove("show");
            }
        }

        function showModalEl(el) {
            if (!el) return;
            if (window.bootstrap?.Modal) {
                window.bootstrap.Modal.getOrCreateInstance(el).show();
            } else {
                el.classList.add("show");
                el.setAttribute("aria-hidden", "false");
            }
        }

        function openLibraryPreviewFromTrigger(trigger) {
            if (!trigger) return;
            const imageUrl = trigger.getAttribute("data-image-url") || "";
            const downloadUrl = trigger.getAttribute("data-download-url") || imageUrl;
            const downloadFilename = trigger.getAttribute("data-download-filename") || "ai-circle-image.png";
            const prompt = trigger.getAttribute("data-prompt") || "Generated image";
            const createdIso = trigger.getAttribute("data-created-at") || "";
            const createdLabel = trigger.getAttribute("data-created-label") || "";
            const convId = trigger.getAttribute("data-conversation-id") || "";
            const convUrl = trigger.getAttribute("data-conversation-url") || "/";
            const convTitle = trigger.getAttribute("data-conversation-title") || "Chat";

            let displayDate = createdLabel;
            if (createdIso) {
                const d = new Date(createdIso);
                if (!Number.isNaN(d.getTime())) {
                    displayDate = d.toLocaleString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                    });
                }
            }

            if (modalImgEl) {
                modalImgEl.src = imageUrl;
                modalImgEl.alt = prompt;
            }
            if (modalPromptEl) modalPromptEl.textContent = prompt;
            if (modalMetaEl) {
                modalMetaEl.textContent = displayDate ? `${convTitle} • ${displayDate}` : convTitle;
            }
            if (modalDownloadEl) {
                modalDownloadEl.href = downloadUrl;
                modalDownloadEl.download = downloadFilename;
            }
            if (modalChatEl) modalChatEl.href = convUrl;
            if (modalReuseBtn) {
                modalReuseBtn.setAttribute("data-conversation-id", convId);
                modalReuseBtn.setAttribute("data-conversation-url", convUrl);
                modalReuseBtn.setAttribute("data-prompt", prompt);
            }
            if (modalDetailsBtn) {
                const viewToken = trigger.getAttribute("data-image-token") || trigger.closest(".aic-library-card")?.getAttribute("data-image-token") || "";
                modalDetailsBtn.setAttribute("data-image-token", viewToken);
            }
            clearLibraryReuseNotice();
            showModalEl(libraryPreviewModalEl);
        }

        function syncCompareBarAndCardsUI() {
            getLibraryCards().forEach((card) => {
                const tok = card.getAttribute("data-image-token") || "";
                const active = compareTokens.includes(tok);
                card.classList.toggle("is-comparing", active);
                const btn = card.querySelector("[data-library-compare]");
                if (btn) {
                    btn.classList.toggle("is-active", active);
                    btn.setAttribute("aria-pressed", active ? "true" : "false");
                    const sp = btn.querySelector("span");
                    if (sp) sp.textContent = active ? "Selected" : "Compare";
                }
            });

            if (compareBarEl) {
                compareBarEl.classList.toggle("d-none", compareTokens.length === 0);
            }
            if (compareStatusTextEl) {
                if (compareTokens.length === 1) {
                    compareStatusTextEl.textContent = "1 image selected — choose 1 more image to compare side by side";
                } else if (compareTokens.length === 2) {
                    compareStatusTextEl.textContent = "2 images ready for side-by-side comparison";
                } else {
                    compareStatusTextEl.textContent = "Select 2 images to compare";
                }
            }
            if (openCompareBtn) {
                openCompareBtn.disabled = compareTokens.length !== 2;
                const sp = openCompareBtn.querySelector("span");
                if (sp) sp.textContent = `Compare Selected (${compareTokens.length}/2)`;
            }
        }

        function renderComparePane(paneEl, details) {
            if (!paneEl || !details) return;
            const imgEl = paneEl.querySelector("[data-compare-img]");
            const titleEl = paneEl.querySelector("[data-compare-title]");
            const favBadge = paneEl.querySelector("[data-compare-fav-badge]");
            const archBadge = paneEl.querySelector("[data-compare-arch-badge]");
            const promptEl = paneEl.querySelector("[data-compare-prompt]");
            const dimsEl = paneEl.querySelector("[data-compare-dimensions]");
            const dateEl = paneEl.querySelector("[data-compare-date]");
            const favBtn = paneEl.querySelector("[data-compare-favorite]");
            const archBtn = paneEl.querySelector("[data-compare-archive]");
            const detBtn = paneEl.querySelector("[data-compare-details]");
            const chatLink = paneEl.querySelector("[data-compare-chat]");

            if (imgEl) {
                imgEl.src = details.image_url || "";
                imgEl.alt = details.display_title || details.prompt || "Comparison image";
            }
            if (titleEl) titleEl.textContent = details.custom_title || details.display_title || details.prompt || "";
            if (favBadge) favBadge.classList.toggle("d-none", !details.is_favorite);
            if (archBadge) archBadge.classList.toggle("d-none", !details.is_archived);
            if (promptEl) promptEl.textContent = details.prompt || "";
            if (dimsEl) {
                const dimStr = details.dimensions_label || "Unavailable";
                dimsEl.textContent = `${dimStr}${details.file_size_label ? ` • ${details.file_size_label}` : ""}`;
            }
            if (dateEl) {
                let dateStr = details.created_date_label || "";
                if (details.created_at) {
                    const parsed = new Date(details.created_at);
                    if (!Number.isNaN(parsed.getTime())) {
                        dateStr = parsed.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
                    }
                }
                dateEl.textContent = dateStr;
            }
            if (favBtn) {
                favBtn.setAttribute("data-image-token", details.token);
                favBtn.classList.toggle("is-active", Boolean(details.is_favorite));
                favBtn.innerHTML = details.is_favorite
                    ? '<i class="bi bi-star-fill" aria-hidden="true"></i><span>Unfavorite</span>'
                    : '<i class="bi bi-star" aria-hidden="true"></i><span>Favorite</span>';
            }
            if (archBtn) {
                archBtn.setAttribute("data-image-token", details.token);
                archBtn.innerHTML = details.is_archived
                    ? '<i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i><span>Restore</span>'
                    : '<i class="bi bi-archive" aria-hidden="true"></i><span>Archive</span>';
            }
            if (detBtn) detBtn.setAttribute("data-image-token", details.token);
            if (chatLink) chatLink.href = details.conversation_url || "#";
        }

        async function openCompareModal(leftTok, rightTok) {
            if (!leftTok || !rightTok || !compareModalEl) return;
            compareTokens = [leftTok, rightTok];
            syncCompareBarAndCardsUI();
            hideModalIfOpen(duplicatesModalEl);
            hideModalIfOpen(similarModalEl);

            if (compareLoadingEl) compareLoadingEl.classList.remove("d-none");
            if (compareErrorEl) compareErrorEl.classList.add("d-none");
            if (compareGridEl) compareGridEl.classList.add("d-none");
            showModalEl(compareModalEl);

            try {
                const [r1, r2] = await Promise.all([
                    fetch(`/api/library/images/${encodeURIComponent(leftTok)}/details`),
                    fetch(`/api/library/images/${encodeURIComponent(rightTok)}/details`),
                ]);
                const [d1, d2] = await Promise.all([
                    r1.json().catch(() => ({})),
                    r2.json().catch(() => ({})),
                ]);
                if (compareLoadingEl) compareLoadingEl.classList.add("d-none");
                if (!r1.ok || !d1.details || !r2.ok || !d2.details) {
                    if (compareErrorTextEl) {
                        compareErrorTextEl.textContent = d1.error || d2.error || "Could not load selected images for comparison.";
                    }
                    if (compareErrorEl) compareErrorEl.classList.remove("d-none");
                    return;
                }
                comparePairData = [d1.details, d2.details];
                renderComparePane(comparePaneLeftEl, comparePairData[0]);
                renderComparePane(comparePaneRightEl, comparePairData[1]);
                if (compareGridEl) compareGridEl.classList.remove("d-none");
            } catch (err) {
                if (compareLoadingEl) compareLoadingEl.classList.add("d-none");
                if (compareErrorTextEl) compareErrorTextEl.textContent = "Network error while loading comparison.";
                if (compareErrorEl) compareErrorEl.classList.remove("d-none");
            }
        }

        function buildScanItemCard(img, isSimilar) {
            const card = document.createElement("div");
            card.className = "aic-scan-item-card";

            const thumb = document.createElement("img");
            thumb.src = img.image_url || "";
            thumb.alt = img.prompt || img.title || "Library image";
            thumb.className = "aic-scan-item-thumb";
            thumb.setAttribute("loading", "lazy");
            card.appendChild(thumb);

            const body = document.createElement("div");
            body.className = "aic-scan-item-body";

            const topBadges = document.createElement("div");
            topBadges.className = "d-flex gap-1 flex-wrap align-items-center";
            if (img.is_archived) {
                const arch = document.createElement("span");
                arch.className = "aic-library-annot-badge";
                arch.textContent = "Archived";
                topBadges.appendChild(arch);
            }
            if (isSimilar && typeof img.similarity_percent === "number") {
                const sim = document.createElement("span");
                sim.className = "aic-library-tag-badge";
                sim.textContent = `${img.similarity_percent}% match`;
                topBadges.appendChild(sim);
            }
            if (topBadges.children.length > 0) body.appendChild(topBadges);

            const titleEl = document.createElement("div");
            titleEl.className = "fw-semibold small";
            titleEl.textContent = img.title || img.prompt || "";
            body.appendChild(titleEl);

            const promptEl = document.createElement("div");
            promptEl.className = "text-muted-custom small";
            promptEl.textContent = img.prompt || "";
            body.appendChild(promptEl);

            const metaEl = document.createElement("div");
            metaEl.className = "text-muted-custom small";
            const extraDims = isSimilar && img.dimensions_label ? ` • ${img.dimensions_label}` : "";
            metaEl.textContent = `${img.conversation_title || "Chat"} • ${img.created_date_label || ""}${extraDims}`;
            body.appendChild(metaEl);

            const acts = document.createElement("div");
            acts.className = "aic-library-card-actions mt-auto pt-1";

            const vBtn = document.createElement("button");
            vBtn.type = "button";
            vBtn.className = "aic-msg-action-btn";
            setLibraryViewDataset(vBtn, img);
            vBtn.textContent = "View";
            acts.appendChild(vBtn);

            const dBtn = document.createElement("button");
            dBtn.type = "button";
            dBtn.className = "aic-msg-action-btn";
            dBtn.setAttribute("data-library-details", "");
            dBtn.setAttribute("data-image-token", img.token);
            dBtn.textContent = "Details";
            acts.appendChild(dBtn);

            const cLink = document.createElement("a");
            cLink.href = img.conversation_url || "#";
            cLink.className = "aic-msg-action-btn text-decoration-none";
            cLink.textContent = "Open Chat";
            acts.appendChild(cLink);

            body.appendChild(acts);
            card.appendChild(body);
            return card;
        }

        function renderScanGroups(listEl, emptyEl, summaryEl, data, isSimilar) {
            if (!listEl) return;
            listEl.innerHTML = "";
            const groups = Array.isArray(data.groups) ? data.groups : [];
            if (summaryEl) {
                summaryEl.textContent = groups.length === 0
                    ? `Scanned ${data.scanned_count ?? 0} images — no matches found`
                    : `Found ${groups.length} ${groups.length === 1 ? "group" : "groups"} across ${data.scanned_count ?? 0} scanned images`;
            }
            if (emptyEl) emptyEl.classList.toggle("d-none", groups.length > 0);
            if (groups.length === 0) return;

            groups.forEach((grp) => {
                const grpCard = document.createElement("div");
                grpCard.className = "aic-scan-group-card";

                const hdr = document.createElement("div");
                hdr.className = "d-flex align-items-center justify-content-between gap-2 flex-wrap";
                const hdrTitle = document.createElement("span");
                hdrTitle.className = "fw-semibold small";
                hdrTitle.textContent = isSimilar
                    ? `Similar Group ${grp.group_index} (${grp.count} images)`
                    : `Duplicate Group ${grp.group_index} (${grp.count} copies • ${grp.file_size_label || ""})`;
                hdr.appendChild(hdrTitle);

                if (Array.isArray(grp.images) && grp.images.length >= 2) {
                    const cmpBtn = document.createElement("button");
                    cmpBtn.type = "button";
                    cmpBtn.className = "aic-msg-action-btn";
                    cmpBtn.setAttribute("data-scan-compare-pair", "");
                    cmpBtn.setAttribute("data-left-token", grp.images[0].token);
                    cmpBtn.setAttribute("data-right-token", grp.images[1].token);
                    cmpBtn.textContent = "Compare Side by Side";
                    hdr.appendChild(cmpBtn);
                }
                grpCard.appendChild(hdr);

                const itemsGrid = document.createElement("div");
                itemsGrid.className = "aic-scan-group-items";
                (grp.images || []).forEach((img) => {
                    itemsGrid.appendChild(buildScanItemCard(img, isSimilar));
                });
                grpCard.appendChild(itemsGrid);
                listEl.appendChild(grpCard);
            });
        }

        async function runDuplicatesScan() {
            if (!duplicatesModalEl) return;
            if (duplicatesLoadingEl) duplicatesLoadingEl.classList.remove("d-none");
            if (duplicatesErrorEl) duplicatesErrorEl.classList.add("d-none");
            if (duplicatesEmptyEl) duplicatesEmptyEl.classList.add("d-none");
            if (duplicatesListEl) duplicatesListEl.innerHTML = "";
            showModalEl(duplicatesModalEl);

            try {
                const resp = await fetch("/api/library/duplicates");
                const data = await resp.json().catch(() => ({}));
                if (duplicatesLoadingEl) duplicatesLoadingEl.classList.add("d-none");
                if (!resp.ok) {
                    if (duplicatesErrorTextEl) duplicatesErrorTextEl.textContent = data.error || "Could not scan duplicates.";
                    if (duplicatesErrorEl) duplicatesErrorEl.classList.remove("d-none");
                    return;
                }
                renderScanGroups(duplicatesListEl, duplicatesEmptyEl, duplicatesSummaryEl, data, false);
            } catch (err) {
                if (duplicatesLoadingEl) duplicatesLoadingEl.classList.add("d-none");
                if (duplicatesErrorTextEl) duplicatesErrorTextEl.textContent = "Network error while scanning duplicates.";
                if (duplicatesErrorEl) duplicatesErrorEl.classList.remove("d-none");
            }
        }

        async function runSimilarScan(thresholdVal) {
            if (!similarModalEl) return;
            const threshold = thresholdVal || similarThresholdSelectEl?.value || "10";
            if (similarLoadingEl) similarLoadingEl.classList.remove("d-none");
            if (similarErrorEl) similarErrorEl.classList.add("d-none");
            if (similarEmptyEl) similarEmptyEl.classList.add("d-none");
            if (similarListEl) similarListEl.innerHTML = "";
            showModalEl(similarModalEl);

            try {
                const resp = await fetch(`/api/library/similar?threshold=${encodeURIComponent(String(threshold))}`);
                const data = await resp.json().catch(() => ({}));
                if (similarLoadingEl) similarLoadingEl.classList.add("d-none");
                if (!resp.ok) {
                    if (similarErrorTextEl) similarErrorTextEl.textContent = data.error || "Could not scan similar images.";
                    if (similarErrorEl) similarErrorEl.classList.remove("d-none");
                    return;
                }
                renderScanGroups(similarListEl, similarEmptyEl, similarSummaryEl, data, true);
            } catch (err) {
                if (similarLoadingEl) similarLoadingEl.classList.add("d-none");
                if (similarErrorTextEl) similarErrorTextEl.textContent = "Network error while scanning similar images.";
                if (similarErrorEl) similarErrorEl.classList.remove("d-none");
            }
        }

        if (findDuplicatesBtn) findDuplicatesBtn.addEventListener("click", runDuplicatesScan);
        if (findSimilarBtn) findSimilarBtn.addEventListener("click", () => runSimilarScan());
        if (similarThresholdSelectEl) {
            similarThresholdSelectEl.addEventListener("change", () => runSimilarScan(similarThresholdSelectEl.value));
        }

        [duplicatesListEl, similarListEl].forEach((listEl) => {
            if (!listEl) return;
            listEl.addEventListener("click", async (event) => {
                const cmpPair = event.target.closest("[data-scan-compare-pair]");
                if (cmpPair) {
                    await openCompareModal(
                        cmpPair.getAttribute("data-left-token"),
                        cmpPair.getAttribute("data-right-token")
                    );
                    return;
                }
                const det = event.target.closest("[data-library-details]");
                if (det) {
                    hideModalIfOpen(duplicatesModalEl);
                    hideModalIfOpen(similarModalEl);
                    await openLibraryImageDetails(det.getAttribute("data-image-token"));
                    return;
                }
                const view = event.target.closest("[data-library-view]");
                if (view) {
                    hideModalIfOpen(duplicatesModalEl);
                    hideModalIfOpen(similarModalEl);
                    openLibraryPreviewFromTrigger(view);
                }
            });
        });

        if (openCompareBtn) {
            openCompareBtn.addEventListener("click", () => {
                if (compareTokens.length === 2) {
                    openCompareModal(compareTokens[0], compareTokens[1]);
                }
            });
        }
        if (clearCompareBtn) {
            clearCompareBtn.addEventListener("click", () => {
                compareTokens = [];
                comparePairData = [null, null];
                syncCompareBarAndCardsUI();
            });
        }
        if (compareSwapBtn) {
            compareSwapBtn.addEventListener("click", () => {
                if (!comparePairData[0] || !comparePairData[1]) return;
                comparePairData = [comparePairData[1], comparePairData[0]];
                compareTokens = [comparePairData[0].token, comparePairData[1].token];
                renderComparePane(comparePaneLeftEl, comparePairData[0]);
                renderComparePane(comparePaneRightEl, comparePairData[1]);
                syncCompareBarAndCardsUI();
            });
        }
        if (compareGridEl) {
            compareGridEl.addEventListener("click", async (event) => {
                const favBtn = event.target.closest("[data-compare-favorite]");
                if (favBtn) {
                    const tok = favBtn.getAttribute("data-image-token");
                    const idx = comparePairData[0]?.token === tok ? 0 : 1;
                    const item = comparePairData[idx];
                    if (!tok || !item) return;
                    favBtn.disabled = true;
                    try {
                        const resp = await fetch(`/api/library/images/${encodeURIComponent(tok)}/favorite`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ favorite: !item.is_favorite }),
                        });
                        const data = await resp.json().catch(() => ({}));
                        if (resp.ok) {
                            item.is_favorite = Boolean(data.is_favorite);
                            renderComparePane(idx === 0 ? comparePaneLeftEl : comparePaneRightEl, item);
                            await fetchLibraryPage({ append: false });
                        }
                    } finally {
                        favBtn.disabled = false;
                    }
                    return;
                }
                const archBtn = event.target.closest("[data-compare-archive]");
                if (archBtn) {
                    const tok = archBtn.getAttribute("data-image-token");
                    const idx = comparePairData[0]?.token === tok ? 0 : 1;
                    const item = comparePairData[idx];
                    if (!tok || !item) return;
                    await setImageArchive(tok, !item.is_archived, archBtn);
                    item.is_archived = !item.is_archived;
                    renderComparePane(idx === 0 ? comparePaneLeftEl : comparePaneRightEl, item);
                    return;
                }
                const detBtn = event.target.closest("[data-compare-details]");
                if (detBtn) {
                    const tok = detBtn.getAttribute("data-image-token");
                    hideModalIfOpen(compareModalEl);
                    if (tok) await openLibraryImageDetails(tok);
                }
            });
        }

        if (libraryGridEl) {
            libraryGridEl.addEventListener("click", async (event) => {
                const compareBtn = event.target.closest("[data-library-compare]");
                if (compareBtn) {
                    const card = compareBtn.closest(".aic-library-card");
                    const token = compareBtn.getAttribute("data-image-token") || card?.getAttribute("data-image-token");
                    if (!token) return;
                    if (compareTokens.includes(token)) {
                        compareTokens = compareTokens.filter((t) => t !== token);
                        syncCompareBarAndCardsUI();
                    } else if (compareTokens.length === 0) {
                        compareTokens = [token];
                        syncCompareBarAndCardsUI();
                    } else if (compareTokens.length === 1) {
                        await openCompareModal(compareTokens[0], token);
                    } else {
                        await openCompareModal(compareTokens[1], token);
                    }
                    return;
                }
                const archiveBtn = event.target.closest("[data-library-archive]");
                if (archiveBtn) {
                    const card = archiveBtn.closest(".aic-library-card");
                    const token = archiveBtn.getAttribute("data-image-token") || card?.getAttribute("data-image-token");
                    const currentArchived = card?.getAttribute("data-archived") === "true";
                    await setImageArchive(token, !currentArchived, archiveBtn);
                    return;
                }
                const detailsBtn = event.target.closest("[data-library-details]");
                if (detailsBtn) {
                    const card = detailsBtn.closest(".aic-library-card");
                    const token = detailsBtn.getAttribute("data-image-token") || card?.getAttribute("data-image-token");
                    if (token) await openLibraryImageDetails(token);
                    return;
                }
                const colRemoveBtn = event.target.closest("[data-collection-remove]");
                if (colRemoveBtn) {
                    const card = colRemoveBtn.closest(".aic-library-card");
                    const colId = colRemoveBtn.getAttribute("data-collection-id");
                    const token = colRemoveBtn.getAttribute("data-image-token") || card?.getAttribute("data-image-token");
                    await updateImageCollectionMembership(card, colId, token, false, colRemoveBtn);
                    return;
                }

                const colToggleItem = event.target.closest("[data-collection-toggle-item]");
                if (colToggleItem) {
                    const card = colToggleItem.closest(".aic-library-card");
                    const colId = colToggleItem.getAttribute("data-collection-id");
                    const token = colToggleItem.getAttribute("data-image-token") || card?.getAttribute("data-image-token");
                    const inCollection = getCardCollectionIds(card).includes(colId);
                    await updateImageCollectionMembership(card, colId, token, !inCollection, colToggleItem);
                    return;
                }

                const reuseBtn = event.target.closest("[data-library-reuse]");
                if (reuseBtn) {
                    await handleReusePromptClick(reuseBtn, false);
                    return;
                }

                const favBtn = event.target.closest("[data-library-favorite]");
                if (favBtn) {
                    const card = favBtn.closest(".aic-library-card");
                    const token = favBtn.getAttribute("data-image-token") || card?.getAttribute("data-image-token");
                    if (!token || favBtn.disabled) return;
                    const currentFav = card?.getAttribute("data-favorited") === "true";
                    favBtn.disabled = true;
                    try {
                        const resp = await fetch(`/api/library/images/${encodeURIComponent(token)}/favorite`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ favorite: !currentFav }),
                        });
                        const data = await resp.json().catch(() => ({}));
                        if (!resp.ok) {
                            showNotice(data.error || "Could not update favorite status.");
                            return;
                        }
                        setCardFavoriteState(card, favBtn, data.is_favorite);
                        if (favoritesOnlyFilter && !data.is_favorite) {
                            await fetchLibraryPage({ append: false });
                        } else {
                            syncLibraryCountAndPaginationUI();
                            refreshLibraryStats();
                        }
                    } catch (err) {
                        showNotice("Network error while updating favorite.");
                    } finally {
                        favBtn.disabled = false;
                    }
                    return;
                }

                const trigger = event.target.closest("[data-library-view]");
                if (!trigger) return;
                openLibraryPreviewFromTrigger(trigger);
            });
        }
    }

    // ----------------------------------------------------------------------
    // Voice Recording & Upload (MediaRecorder API)
    // ----------------------------------------------------------------------
    function getSupportedAudioMimeType() {
        if (typeof window.MediaRecorder !== "function" || typeof window.MediaRecorder.isTypeSupported !== "function") {
            return "";
        }
        const candidates = [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/ogg;codecs=opus",
            "audio/ogg",
            "audio/mp4",
        ];
        return candidates.find((mime) => window.MediaRecorder.isTypeSupported(mime)) || "";
    }

    function getAudioExtension(mimeType) {
        const lower = String(mimeType || "").toLowerCase();
        if (lower.includes("ogg")) return "ogg";
        if (lower.includes("mp4") || lower.includes("m4a")) return "m4a";
        if (lower.includes("wav")) return "wav";
        if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
        return "webm";
    }

    function stopVoiceTracks() {
        if (voiceStream) {
            voiceStream.getTracks().forEach((track) => {
                try {
                    track.stop();
                } catch (err) {
                    // Ignore already stopped track
                }
            });
            voiceStream = null;
        }
    }

    function stopVoiceTimer() {
        if (voiceTimerInterval) {
            window.clearInterval(voiceTimerInterval);
            voiceTimerInterval = null;
        }
    }

    function revokeVoicePreview() {
        if (voicePreviewUrl) {
            URL.revokeObjectURL(voicePreviewUrl);
            voicePreviewUrl = null;
        }
        if (voicePreviewAudioEl) {
            voicePreviewAudioEl.removeAttribute("src");
            voicePreviewAudioEl.load();
        }
        if (voicePreviewWrapEl) {
            voicePreviewWrapEl.classList.add("d-none");
        }
    }

    function clearVoiceError() {
        if (voiceErrorBannerEl) voiceErrorBannerEl.classList.add("d-none");
        if (voiceErrorTextEl) voiceErrorTextEl.textContent = "";
    }

    function showVoiceError(message) {
        if (voicePanelEl) voicePanelEl.classList.remove("d-none");
        if (voiceStatusDotEl) voiceStatusDotEl.className = "aic-voice-dot is-error";
        if (voiceStatusTextEl) voiceStatusTextEl.textContent = "Voice recording error";
        if (voiceStopBtn) voiceStopBtn.classList.add("d-none");
        if (voiceSendBtn) {
            voiceSendBtn.classList.toggle("d-none", !voiceBlob);
            voiceSendBtn.disabled = isUploadingVoice;
        }
        if (voiceErrorTextEl) voiceErrorTextEl.textContent = message;
        if (voiceErrorBannerEl) voiceErrorBannerEl.classList.remove("d-none");
        showNotice(message);
    }

    function updateVoiceTimerDisplay(elapsedSec) {
        if (voiceTimerEl) {
            voiceTimerEl.textContent = formatVoiceDuration(elapsedSec);
        }
    }

    function mapMicrophoneError(err) {
        const name = err?.name || "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
            return "Microphone permission was denied. Allow microphone access in your browser and try again.";
        }
        if (name === "NotFoundError" || name === "DevicesNotFoundError") {
            return "No microphone was detected on this device.";
        }
        if (name === "NotReadableError" || name === "TrackStartError") {
            return "Microphone is busy or unavailable in another application.";
        }
        return err?.message || "Could not start microphone recording.";
    }

    function cancelVoiceRecording(silent = false) {
        voiceCanceled = true;
        stopVoiceTimer();
        if (voiceRecorder && voiceRecorder.state !== "inactive") {
            try {
                voiceRecorder.stop();
            } catch (err) {
                // Ignore stop errors during cancel
            }
        }
        stopVoiceTracks();
        voiceRecorder = null;
        voiceChunks = [];
        voiceBlob = null;
        voiceDurationSeconds = 0;
        isRecordingVoice = false;
        revokeVoicePreview();
        clearVoiceError();

        if (voiceRecordBtn) voiceRecordBtn.classList.remove("is-recording");
        if (voicePanelEl) voicePanelEl.classList.add("d-none");
        if (voiceStopBtn) voiceStopBtn.classList.remove("d-none");
        if (voiceSendBtn) {
            voiceSendBtn.classList.add("d-none");
            voiceSendBtn.disabled = false;
        }
        updateVoiceTimerDisplay(0);
        if (!silent) {
            composerInput?.focus();
        }
    }

    async function startVoiceRecording() {
        if (activeConversation && !activeConversation.can_send) {
            showNotice("Read-only participants cannot record voice messages.");
            return;
        }
        if (isRecordingVoice || isUploadingVoice) {
            return;
        }

        clearVoiceError();
        revokeVoicePreview();
        voiceBlob = null;
        voiceChunks = [];
        voiceDurationSeconds = 0;

        if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder !== "function") {
            showVoiceError("Voice recording is not supported in this browser.");
            return;
        }

        try {
            voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            stopVoiceTracks();
            showVoiceError(mapMicrophoneError(err));
            return;
        }

        try {
            const preferredMime = getSupportedAudioMimeType();
            voiceRecorder = preferredMime
                ? new window.MediaRecorder(voiceStream, { mimeType: preferredMime })
                : new window.MediaRecorder(voiceStream);
        } catch (err) {
            stopVoiceTracks();
            showVoiceError("Unable to initialize audio recorder for this browser.");
            return;
        }

        voiceCanceled = false;
        isRecordingVoice = true;
        voiceStartedAtMs = Date.now();
        updateVoiceTimerDisplay(0);

        if (voiceRecordBtn) voiceRecordBtn.classList.add("is-recording");
        if (voicePanelEl) voicePanelEl.classList.remove("d-none");
        if (voiceStatusDotEl) voiceStatusDotEl.className = "aic-voice-dot is-pulsing";
        if (voiceStatusTextEl) voiceStatusTextEl.textContent = "Recording voice message...";
        if (voiceStopBtn) voiceStopBtn.classList.remove("d-none");
        if (voiceSendBtn) voiceSendBtn.classList.add("d-none");

        voiceRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) {
                voiceChunks.push(event.data);
            }
        };

        voiceRecorder.onerror = () => {
            stopVoiceTimer();
            stopVoiceTracks();
            isRecordingVoice = false;
            if (voiceRecordBtn) voiceRecordBtn.classList.remove("is-recording");
            showVoiceError("An error occurred while recording audio.");
        };

        voiceRecorder.onstop = () => {
            stopVoiceTimer();
            stopVoiceTracks();
            isRecordingVoice = false;
            if (voiceRecordBtn) voiceRecordBtn.classList.remove("is-recording");

            if (voiceCanceled) {
                voiceChunks = [];
                voiceBlob = null;
                return;
            }

            const elapsed = Math.max(0.1, (Date.now() - voiceStartedAtMs) / 1000);
            voiceDurationSeconds = Math.round(elapsed * 100) / 100;
            const recordedMime = voiceRecorder?.mimeType || "audio/webm";
            const blob = new Blob(voiceChunks, { type: recordedMime });
            voiceChunks = [];

            if (!blob || blob.size === 0) {
                voiceBlob = null;
                showVoiceError("No audio was captured. Please try recording again.");
                return;
            }

            voiceBlob = blob;
            voicePreviewUrl = URL.createObjectURL(blob);
            if (voicePreviewAudioEl) {
                voicePreviewAudioEl.src = voicePreviewUrl;
            }
            if (voicePreviewWrapEl) voicePreviewWrapEl.classList.remove("d-none");
            if (voiceStatusDotEl) voiceStatusDotEl.className = "aic-voice-dot is-ready";
            if (voiceStatusTextEl) voiceStatusTextEl.textContent = "Voice message ready to send";
            updateVoiceTimerDisplay(voiceDurationSeconds);
            if (voiceStopBtn) voiceStopBtn.classList.add("d-none");
            if (voiceSendBtn) {
                voiceSendBtn.classList.remove("d-none");
                voiceSendBtn.disabled = false;
            }
        };

        voiceTimerInterval = window.setInterval(() => {
            const elapsed = (Date.now() - voiceStartedAtMs) / 1000;
            updateVoiceTimerDisplay(elapsed);
        }, 250);

        voiceRecorder.start(250);
    }

    function stopVoiceRecording() {
        if (!voiceRecorder || voiceRecorder.state === "inactive") {
            return;
        }
        voiceRecorder.stop();
    }

    async function uploadRecordedVoiceMessage() {
        if (isUploadingVoice || !voiceBlob) return;
        if (activeConversation && !activeConversation.can_send) {
            showVoiceError("Read-only participants cannot send voice messages.");
            return;
        }

        isUploadingVoice = true;
        clearVoiceError();
        if (voiceSendBtn) voiceSendBtn.disabled = true;
        if (voiceCancelBtn) voiceCancelBtn.disabled = true;
        if (voiceStatusTextEl) voiceStatusTextEl.textContent = "Sending & transcribing voice...";

        try {
            if (!activeConversation) {
                await createNewConversation(false);
            }

            if (messagesListEl && !document.getElementById("aicTypingIndicator")) {
                document.getElementById("aicEmptyThread")?.remove();
                messagesListEl.appendChild(createLoadingIndicator());
                scrollChatToBottom();
            }

            const formData = new FormData();
            const ext = getAudioExtension(voiceBlob.type);
            formData.append("audio", voiceBlob, `voice-message.${ext}`);
            formData.append("duration_seconds", String(voiceDurationSeconds || 0));
            formData.append("model", getSelectedModel());
            if (activeShareToken) {
                formData.append("share_token", activeShareToken);
            }

            const resp = await fetch(`/chat/api/conversations/${activeConversation.id}/voice`, {
                method: "POST",
                headers: activeShareToken ? { "X-Share-Token": activeShareToken } : {},
                body: formData,
            });
            document.getElementById("aicTypingIndicator")?.remove();

            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                showVoiceError(data.error || "Failed to upload voice message.");
                return;
            }

            document.getElementById("aicEmptyThread")?.remove();
            if (data.message && messagesListEl) {
                const existing = messagesListEl.querySelector(`[data-message-id="${data.message.id}"]`);
                const voiceRow = createMessageElement(data.message);
                if (existing) {
                    existing.replaceWith(voiceRow);
                } else {
                    messagesListEl.appendChild(voiceRow);
                }
            }

            if (data.conversation) {
                activeConversation = {
                    ...activeConversation,
                    ...data.conversation,
                };
                if (conversationTitleEl) {
                    conversationTitleEl.textContent = activeConversation.title;
                }
                upsertRecentChatItem(activeConversation);
                syncSharingUI(activeConversation);
            }

            if (data.assistant_message && messagesListEl) {
                if (!messagesListEl.querySelector(`[data-message-id="${data.assistant_message.id}"]`)) {
                    const aiRow = createMessageElement(data.assistant_message);
                    messagesListEl.appendChild(aiRow);
                    maybeAutoReadAssistantMessage(aiRow, data.assistant_message);
                }
            } else {
                const failure = data.transcript_error || data.ai_error;
                if (failure?.message && messagesListEl) {
                    messagesListEl.appendChild(createAiErrorElement(failure.message));
                    showNotice(failure.message);
                }
            }

            cancelVoiceRecording(true);
            scrollChatToBottom();
        } catch (err) {
            document.getElementById("aicTypingIndicator")?.remove();
            showVoiceError(err?.message || "Network error while uploading voice message.");
        } finally {
            isUploadingVoice = false;
            if (voiceSendBtn) voiceSendBtn.disabled = false;
            if (voiceCancelBtn) voiceCancelBtn.disabled = false;
        }
    }

    if (voiceRecordBtn) {
        voiceRecordBtn.addEventListener("click", () => {
            if (isRecordingVoice) {
                stopVoiceRecording();
                return null;
            }
            return startVoiceRecording();
        });
    }

    if (voiceStopBtn) {
        voiceStopBtn.addEventListener("click", stopVoiceRecording);
    }

    if (voiceSendBtn) {
        voiceSendBtn.addEventListener("click", uploadRecordedVoiceMessage);
    }

    if (voiceCancelBtn) {
        voiceCancelBtn.addEventListener("click", () => cancelVoiceRecording(false));
    }

    if (imageModeBtn) {
        imageModeBtn.addEventListener("click", () => {
            if (activeConversation && !activeConversation.can_send) {
                showNotice("This conversation is read-only.");
                return;
            }
            setImageMode(!activeImageMode);
            if (activeImageMode) {
                composerInput?.focus();
            }
        });
    }

    if (imageModeCancelBtn) {
        imageModeCancelBtn.addEventListener("click", () => {
            setImageMode(false);
            composerInput?.focus();
        });
    }

    if (composerForm) {
        composerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const message = composerInput?.value.trim() || "";
            if (!message) {
                showNotice(
                    activeImageMode
                        ? "Please describe the image you want to generate."
                        : "Please enter a message first."
                );
                composerInput?.focus();
                return;
            }
            const slashMatch = message.match(/^\/imagine(?:\s+([\s\S]*))?$/i);
            if (slashMatch) {
                const desc = (slashMatch[1] || "").trim();
                if (!desc) {
                    setImageMode(true);
                    if (composerInput) {
                        composerInput.value = "";
                        autoResizeTextarea(composerInput);
                    }
                    showNotice("Describe the image you want to generate after /imagine.");
                    composerInput?.focus();
                    return;
                }
                await sendImageGenerationPrompt(desc);
                return;
            }
            if (activeImageMode) {
                await sendImageGenerationPrompt(message);
                return;
            }
            await sendChatMessage(message);
        });
    }

    document.querySelectorAll("[data-missing-route]").forEach((element) => {
        element.addEventListener("click", () => {
            const featureName = element.getAttribute("data-feature-name") || "This feature";
            const routePath = element.getAttribute("data-missing-route") || "";
            if (isMobileViewport()) {
                closeMobileSidebar();
            }
            showNotice(`${featureName} route (${routePath}) will be implemented in an upcoming phase.`);
        });
    });

    window.addEventListener("beforeunload", () => {
        stopSpeech();
    });

    window.addEventListener("popstate", async () => {
        const match = window.location.pathname.match(/^\/chat\/(\d+)$/);
        if (match) {
            activeShareToken = null;
            try {
                await loadConversation(match[1], false);
            } catch (err) {
                window.location.reload();
            }
        } else if (window.location.pathname === "/") {
            window.location.reload();
        }
    });

    // Hydrate initial conversation & user state
    const initialStateEl = document.getElementById("aicInitialState");
    if (initialStateEl) {
        try {
            const initialState = JSON.parse(initialStateEl.textContent || "{}");
            currentUserProfile = initialState.current_user || null;
            activeShareToken = initialState.share_token || null;
            syncLanguageUI(
                initialState.preferred_language ||
                currentUserProfile?.preferred_language ||
                "English",
                initialState.auto_translate !== undefined ? initialState.auto_translate : true
            );
            if (initialState.conversation) {
                openConversationView(initialState.conversation, false);
                try {
                    const params = new URLSearchParams(window.location.search || "");
                    const rawHl = params.get("highlight");
                    if (rawHl && /^\d+$/.test(rawHl)) {
                        highlightTargetMessage(Number(rawHl));
                        params.delete("highlight");
                        const cleanedUrl = params.toString()
                            ? `${window.location.pathname}?${params.toString()}`
                            : window.location.pathname;
                        window.history?.replaceState?.(
                            { conversationId: initialState.conversation.id },
                            "",
                            cleanedUrl
                        );
                    }
                } catch (hlErr) {
                    // Ignore invalid highlight param
                }
            }
        } catch (err) {
            // Ignore malformed initial state JSON.
        }
    }

    // Apply reused image prompt from Library if targeted at the active conversation
    try {
        const rawReuse = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("aic-reuse-prompt") : null;
        if (rawReuse && composerInput) {
            sessionStorage.removeItem("aic-reuse-prompt");
            const parsedReuse = JSON.parse(rawReuse);
            if (
                parsedReuse &&
                typeof parsedReuse.prompt === "string" &&
                activeConversation &&
                String(parsedReuse.conversationId) === String(activeConversation.id)
            ) {
                if (activeConversation.can_send === false) {
                    showNotice("This conversation is read-only.");
                } else {
                    setImageMode(true);
                    composerInput.value = parsedReuse.prompt;
                    autoResizeTextarea(composerInput);
                    composerInput.focus();
                }
            }
        }
    } catch (err) {
        // Ignore invalid reuse prompt state
    }
});
