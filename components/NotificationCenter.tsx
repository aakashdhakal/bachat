'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useBudget } from '@/lib/context/BudgetContext';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Zap,
  CalendarClock,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface NotificationCenterProps {
  className?: string;
}

export function NotificationCenter({ className }: NotificationCenterProps = {}) {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    enableWebPushNotifications,
  } = useBudget();

  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Automatically prompt/enable web push on first load if not prompted yet
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return;

    const hasPrompted = localStorage.getItem('bachat_push_prompted');
    if (!hasPrompted && Notification.permission === 'default') {
      localStorage.setItem('bachat_push_prompted', 'true');
      enableWebPushNotifications().catch(() => {
        // User may dismiss browser prompt
      });
    }
  }, [enableWebPushNotifications]);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Listen for close-notifications event from other popups
  useEffect(() => {
    const handleClose = () => setIsOpen(false);
    window.addEventListener('close-notifications', handleClose);
    return () => window.removeEventListener('close-notifications', handleClose);
  }, []);

  const handleToggle = () => {
    if (!isOpen) {
      window.dispatchEvent(new CustomEvent('close-calculator'));
      window.dispatchEvent(new CustomEvent('close-user-menu'));
    }
    setIsOpen(!isOpen);
  };

  const formatTimestamp = (dateStr: string) => {
    try {
      const dt = new Date(dateStr);
      const diffMs = Date.now() - dt.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return dt.toISOString().slice(0, 10);
    } catch {
      return '';
    }
  };

  const getNotificationIcon = (type: string) => {
    if (type === 'BILL_OVERDUE') return AlertTriangle;
    if (type === 'BILL_UNPAID') return Zap;
    if (type === 'RECURRING_DUE') return CalendarClock;
    return Bell;
  };

  return (
    <div ref={popoverRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        isActive={isOpen}
        aria-expanded={isOpen}
        onClick={handleToggle}
        aria-label={
          unreadNotificationsCount > 0
            ? `Notifications, ${unreadNotificationsCount} unread`
            : 'Notifications'
        }
        className={cn('relative', className)}
        title="Notifications"
      >
        <Bell className="h-4 w-4" />

        {unreadNotificationsCount > 0 && (
          <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-emerald-600 ring-2 ring-white dark:bg-emerald-400 dark:ring-zinc-950" />
        )}
      </Button>

      {isOpen && (
        <div className="fixed top-16 right-4 z-[150] flex w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg animate-in fade-in-0 zoom-in-95 duration-150 sm:right-6 sm:w-96 dark:border-zinc-800 dark:bg-zinc-900">
          {/* Header */}
          <div className="flex h-12 items-center justify-between gap-2 border-b border-zinc-100 px-4 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Notifications
              {unreadNotificationsCount > 0 && (
                <span className="ml-1.5 font-normal text-zinc-500 dark:text-zinc-400">
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount} unread
                </span>
              )}
            </h3>

            {unreadNotificationsCount > 0 && (
              <Button
                variant="ghost"
                size="xs"
                onClick={markAllNotificationsRead}
                className="text-emerald-700 dark:text-emerald-400"
              >
                <CheckCheck />
                Mark all as read
              </Button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[380px] divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-800">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-10 text-center">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  <Bell className="h-5 w-5" aria-hidden />
                </div>
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  You&apos;re all caught up
                </p>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Bill reminders and alerts will show up here.
                </p>
              </div>
            ) : (
              notifications.map((n) => {
                const isUnread = n.status === 'unread';
                const IconComponent = getNotificationIcon(n.type);
                const isOverdue = n.type === 'BILL_OVERDUE';

                return (
                  <div
                    key={n.id}
                    className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                  >
                    <IconComponent
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        isOverdue ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-400'
                      )}
                      aria-hidden
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p
                          className={cn(
                            'truncate text-sm',
                            isUnread
                              ? 'font-medium text-zinc-900 dark:text-zinc-100'
                              : 'text-zinc-600 dark:text-zinc-400'
                          )}
                        >
                          {n.title}
                        </p>
                        {isUnread && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" title="Unread" />
                        )}
                      </div>

                      <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {n.message}
                      </p>

                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">
                          {formatTimestamp(n.created_at)}
                        </span>

                        <div className="flex items-center gap-1">
                          {isUnread && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              onClick={() => markNotificationRead(n.id)}
                              title="Mark as read"
                              aria-label="Mark as read"
                            >
                              <Check />
                              Mark read
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => deleteNotification(n.id)}
                            className="hover:text-rose-600 dark:hover:text-rose-400"
                            title="Delete notification"
                            aria-label="Delete notification"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="flex h-11 items-center justify-between border-t border-zinc-100 px-4 dark:border-zinc-800">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {notifications.length} notification{notifications.length === 1 ? '' : 's'}
              </span>
              <Button
                variant="ghost"
                size="xs"
                onClick={clearAllNotifications}
                className="hover:text-rose-600 dark:hover:text-rose-400"
              >
                Clear all
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
