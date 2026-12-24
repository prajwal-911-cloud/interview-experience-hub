export default function NotificationItem({ notification }) {
  return (
    <div className="liquid-glass-panel p-3">
      <p className="text-sm text-slate-800 dark:text-slate-200">{notification.message}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{new Date(notification.createdAt).toLocaleString()}</p>
    </div>
  );
}
