import { forwardRef } from 'react';
import {
    IconAdjustmentsHorizontal as TIconAdjustmentsHorizontal,
    IconAlertCircle as TIconAlertCircle,
    IconAlertTriangle as TIconAlertTriangle,
    IconArrowBackUp as TIconArrowBackUp,
    IconArrowDown as TIconArrowDown,
    IconArrowLeft as TIconArrowLeft,
    IconArrowRight as TIconArrowRight,
    IconArrowUp as TIconArrowUp,
    IconArticle as TIconArticle,
    IconBell as TIconBell,
    IconBolt as TIconBolt,
    IconBook as TIconBook,
    IconBookmarkCheck as TIconBookmarkCheck,
    IconBooks as TIconBooks,
    IconBrain as TIconBrain,
    IconBriefcase as TIconBriefcase,
    IconBrush as TIconBrush,
    IconBulb as TIconBulb,
    IconCalendar as TIconCalendar,
    IconCheck as TIconCheck,
    IconChecklist as TIconChecklist,
    IconChevronDown as TIconChevronDown,
    IconChevronLeft as TIconChevronLeft,
    IconChevronRight as TIconChevronRight,
    IconChevronUp as TIconChevronUp,
    IconCircle as TIconCircle,
    IconCircleCheck as TIconCircleCheck,
    IconCircleDot as TIconCircleDot,
    IconCircleX as TIconCircleX,
    IconClock as TIconClock,
    IconCloudUpload as TIconCloudUpload,
    IconColorPicker as TIconColorPicker,
    IconCopy as TIconCopy,
    IconCornerDownLeft as TIconCornerDownLeft,
    IconCornerDownRight as TIconCornerDownRight,
    IconDeviceDesktop as TIconDeviceDesktop,
    IconDots as TIconDots,
    IconDotsVertical as TIconDotsVertical,
    IconDownload as TIconDownload,
    IconEdit as TIconEdit,
    IconFile as TIconFile,
    IconFilter as TIconFilter,
    IconFlag as TIconFlag,
    IconFolder as TIconFolder,
    IconFolderOpen as TIconFolderOpen,
    IconGitBranch as TIconGitBranch,
    IconGripVertical as TIconGripVertical,
    IconHeart as TIconHeart,
    IconHelpCircle as TIconHelpCircle,
    IconHistory as TIconHistory,
    IconHome as TIconHome,
    IconInbox as TIconInbox,
    IconInfoCircle as TIconInfoCircle,
    IconKey as TIconKey,
    IconLanguage as TIconLanguage,
    IconLayersIntersect as TIconLayersIntersect,
    IconLayoutSidebar as TIconLayoutSidebar,
    IconLayoutSidebarLeftExpand as TIconLayoutSidebarLeftExpand,
    IconLayoutSidebarRight as TIconLayoutSidebarRight,
    IconLink as TIconLink,
    IconListCheck as TIconListCheck,
    IconLoader as TIconLoader,
    IconLoader2 as TIconLoader2,
    IconLock as TIconLock,
    IconLogout as TIconLogout,
    IconMail as TIconMail,
    IconMaximize as TIconMaximize,
    IconMenu as TIconMenu,
    IconMessage as TIconMessage,
    IconMessageCircle as TIconMessageCircle,
    IconMinimize as TIconMinimize,
    IconMinus as TIconMinus,
    IconMoon as TIconMoon,
    IconPalette as TIconPalette,
    IconPaperclip as TIconPaperclip,
    IconPencil as TIconPencil,
    IconPhoto as TIconPhoto,
    IconPlayerPause as TIconPlayerPause,
    IconPlayerPlay as TIconPlayerPlay,
    IconPlayerSkipForward as TIconPlayerSkipForward,
    IconPlayerStop as TIconPlayerStop,
    IconPlus as TIconPlus,
    IconPoint as TIconPoint,
    IconPuzzle as TIconPuzzle,
    IconRectangle as TIconRectangle,
    IconRefresh as TIconRefresh,
    IconResize as TIconResize,
    IconRocket as TIconRocket,
    IconRotate2 as TIconRotate2,
    IconSearch as TIconSearch,
    IconSelector as TIconSelector,
    IconSend as TIconSend,
    IconServer as TIconServer,
    IconSettings as TIconSettings,
    IconShield as TIconShield,
    IconSquare as TIconSquare,
    IconStar as TIconStar,
    IconSun as TIconSun,
    IconTag as TIconTag,
    IconTerminal as TIconTerminal,
    IconTrash as TIconTrash,
    IconUpload as TIconUpload,
    IconUser as TIconUser,
    IconUsers as TIconUsers,
    IconWorld as TIconWorld,
    IconX as TIconX,
} from '@tabler/icons-react';

const sizes = { 'extra-small': 8, small: 12, default: 16, large: 20, 'extra-large': 24 };

// Keep the existing button labels and size contracts while drawing all application glyphs at 1.5.
function glyph(Component, label) {
    return forwardRef(function PennyIcon({ size, strokeWidth: _strokeWidth, style, ...props }, ref) {
        const px = sizes[size] ?? size ?? (label ? 16 : 24);
        return <Component ref={ref} data-penny-icon="" size={px} stroke={1.5} style={style}
            aria-hidden={label ? undefined : 'true'}
            {...(label ? { role: 'img', 'aria-label': label } : {})} {...props} />;
    });
}

export const ArrowDown = glyph(TIconArrowDown);
export const ArrowLeft = glyph(TIconArrowLeft);
export const ArrowRight = glyph(TIconArrowRight);
export const ArrowUp = glyph(TIconArrowUp);
export const Bell = glyph(TIconBell);
export const BookmarkCheck = glyph(TIconBookmarkCheck);
export const Brain = glyph(TIconBrain);
export const Calendar = glyph(TIconCalendar);
export const Check = glyph(TIconCheck);
export const ChevronDown = glyph(TIconChevronDown);
export const ChevronLeft = glyph(TIconChevronLeft);
export const ChevronRight = glyph(TIconChevronRight);
export const ChevronUp = glyph(TIconChevronUp);
export const ChevronsUpDown = glyph(TIconSelector);
export const Circle = glyph(TIconCircle);
export const CircleAlert = glyph(TIconAlertCircle);
export const CircleCheck = glyph(TIconCircleCheck);
export const CircleDot = glyph(TIconCircleDot);
export const CircleX = glyph(TIconCircleX);
export const Clock = glyph(TIconClock);
export const Copy = glyph(TIconCopy);
export const CornerDownLeft = glyph(TIconCornerDownLeft);
export const CornerDownRight = glyph(TIconCornerDownRight);
export const Dot = glyph(TIconPoint);
export const Ellipsis = glyph(TIconDots);
export const EllipsisVertical = glyph(TIconDotsVertical);
export const File = glyph(TIconFile);
export const Folder = glyph(TIconFolder);
export const GitBranch = glyph(TIconGitBranch);
export const Globe = glyph(TIconWorld);
export const GripVertical = glyph(TIconGripVertical);
export const Heart = glyph(TIconHeart);
export const History = glyph(TIconHistory);
export const Home = glyph(TIconHome);
export const IconAlertTriangle = glyph(TIconAlertTriangle, 'alert_triangle');
export const IconArrowDown = glyph(TIconArrowDown, 'arrow_down');
export const IconArrowRight = glyph(TIconArrowRight, 'arrow_right');
export const IconArrowUp = glyph(TIconArrowUp, 'arrow_up');
export const IconArticle = glyph(TIconArticle, 'article');
export const IconBolt = glyph(TIconBolt, 'bolt');
export const IconBook = glyph(TIconBook, 'book');
export const IconBranch = glyph(TIconGitBranch, 'branch');
export const IconBriefcase = glyph(TIconBriefcase, 'briefcase');
export const IconCheckCircleStroked = glyph(TIconCircleCheck, 'check_circle_stroked');
export const IconCheckList = glyph(TIconChecklist, 'check_list');
export const IconChevronDown = glyph(TIconChevronDown, 'chevron_down');
export const IconChevronRight = glyph(TIconChevronRight, 'chevron_right');
export const IconClear = glyph(TIconCircleX, 'clear');
export const IconClose = glyph(TIconX, 'close');
export const IconCloudUploadStroked = glyph(TIconCloudUpload, 'cloud_upload_stroked');
export const IconComment = glyph(TIconMessage, 'comment');
export const IconDelete = glyph(TIconTrash, 'delete');
export const IconDesktop = glyph(TIconDeviceDesktop, 'desktop');
export const IconDownload = glyph(TIconDownload, 'download');
export const IconEdit = glyph(TIconPencil, 'edit');
export const IconFile = glyph(TIconFile, 'file');
export const IconFlag = glyph(TIconFlag, 'flag');
export const IconFolder = glyph(TIconFolder, 'folder');
export const IconFolderOpen = glyph(TIconFolderOpen, 'folder_open');
export const IconGlobe = glyph(TIconWorld, 'globe');
export const IconHelpCircle = glyph(TIconHelpCircle, 'help_circle');
export const IconHome = glyph(TIconHome, 'home');
export const IconInbox = glyph(TIconInbox, 'inbox');
export const IconKey = glyph(TIconKey, 'key');
export const IconLayers = glyph(TIconLayersIntersect, 'layers');
export const IconLock = glyph(TIconLock, 'lock');
export const IconMinus = glyph(TIconMinus, 'minus');
export const IconPaperclip = glyph(TIconPaperclip, 'paperclip');
export const IconPlay = glyph(TIconPlayerPlay, 'play');
export const IconPlus = glyph(TIconPlus, 'plus');
export const IconPuzzle = glyph(TIconPuzzle, 'puzzle');
export const IconRefresh = glyph(TIconRefresh, 'refresh');
export const IconSearch = glyph(TIconSearch, 'search');
export const IconSend = glyph(TIconSend, 'send');
export const IconServer = glyph(TIconServer, 'server');
export const IconSetting = glyph(TIconSettings, 'setting');
export const IconShield = glyph(TIconShield, 'shield');
export const IconStar = glyph(TIconStar, 'star');
export const IconStop = glyph(TIconPlayerStop, 'stop');
export const IconTerminal = glyph(TIconTerminal, 'terminal');
export const IconTick = glyph(TIconCheck, 'tick');
export const IconTickCircle = glyph(TIconCircleCheck, 'tick_circle');
export const IconUndo = glyph(TIconArrowBackUp, 'undo');
export const IconUser = glyph(TIconUser, 'user');
export const IconUserGroup = glyph(TIconUsers, 'user_group');
export const ImageIcon = glyph(TIconPhoto);
export const Inbox = glyph(TIconInbox);
export const Info = glyph(TIconInfoCircle);
export const KeyRound = glyph(TIconKey);
export const Languages = glyph(TIconLanguage);
export const Lightbulb = glyph(TIconBulb);
export const Link = glyph(TIconLink);
export const ListFilter = glyph(TIconFilter);
export const ListTodo = glyph(TIconListCheck);
export const Loader = glyph(TIconLoader);
export const LoaderCircle = glyph(TIconLoader2);
export const Lock = glyph(TIconLock);
export const LogOut = glyph(TIconLogout);
export const Mail = glyph(TIconMail);
export const Maximize2 = glyph(TIconMaximize);
export const Menu = glyph(TIconMenu);
export const MessageCircle = glyph(TIconMessageCircle);
export const MessageSquare = glyph(TIconMessage);
export const Minimize2 = glyph(TIconMinimize);
export const Minus = glyph(TIconMinus);
export const Monitor = glyph(TIconDeviceDesktop);
export const Moon = glyph(TIconMoon);
export const Paintbrush = glyph(TIconBrush);
export const Palette = glyph(TIconPalette);
export const PanelLeft = glyph(TIconLayoutSidebar);
export const PanelLeftOpen = glyph(TIconLayoutSidebarLeftExpand);
export const PanelRight = glyph(TIconLayoutSidebarRight);
export const Pause = glyph(TIconPlayerPause);
export const Pencil = glyph(TIconPencil);
export const PencilLine = glyph(TIconEdit);
export const Pipette = glyph(TIconColorPicker);
export const Play = glyph(TIconPlayerPlay);
export const Plus = glyph(TIconPlus);
export const RectangleHorizontal = glyph(TIconRectangle);
export const RefreshCw = glyph(TIconRefresh);
export const Rocket = glyph(TIconRocket);
export const RotateCcw = glyph(TIconRotate2);
export const Scaling = glyph(TIconResize);
export const Search = glyph(TIconSearch);
export const Server = glyph(TIconServer);
export const Settings = glyph(TIconSettings);
export const Shield = glyph(TIconShield);
export const SkipForward = glyph(TIconPlayerSkipForward);
export const SlidersHorizontal = glyph(TIconAdjustmentsHorizontal);
export const Square = glyph(TIconSquare);
export const SquareLibrary = glyph(TIconBooks);
export const Star = glyph(TIconStar);
export const Sun = glyph(TIconSun);
export const Tag = glyph(TIconTag);
export const Trash2 = glyph(TIconTrash);
export const TriangleAlert = glyph(TIconAlertTriangle);
export const Upload = glyph(TIconUpload);
export const User = glyph(TIconUser);
export const Users = glyph(TIconUsers);
export const X = glyph(TIconX);
