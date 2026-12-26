'use client';

import React, { useEffect, useState } from 'react';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Card,
  PageHeader,
  Button,
  Input,
  Select,
  Modal,
  LoadingState,
  EmptyState,
  AlertBanner,
  Badge,
} from '@/components/ui';
import { Plus, Pencil, Trash2, ShieldCheck, Lock } from 'lucide-react';

const ALL_PERMISSIONS = [
  { key: 'farmers', label: 'Farmers' },
  { key: 'purchases', label: 'Tobacco Purchases' },
  { key: 'inventory', label: 'Inventory Batches' },
  { key: 'processing', label: 'Processing Stages' },
  { key: 'workers', label: 'Workers & Attendance' },
  { key: 'salaries', label: 'Salaries & Advances' },
  { key: 'karuppatti', label: 'Karuppatti' },
  { key: 'sales', label: 'Sales & Invoices' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'reports', label: 'Financial Reports' },
  { key: 'settings', label: 'Settings' },
];

export default function UsersPage() {
  const { isAdmin, user: currentUser } = useAuth();
  const { t, tRole, tStatus } = useLanguage();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'STAFF' as 'ADMIN' | 'STAFF',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    permissions: ['farmers', 'purchases', 'inventory', 'processing', 'workers', 'salaries'],
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get('/users');
      setUsers(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) fetchUsers();
    else setLoading(false);
  }, [isAdmin]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      username: '',
      email: '',
      password: '',
      role: 'STAFF',
      status: 'ACTIVE',
      permissions: ['farmers', 'purchases', 'inventory', 'processing', 'workers', 'salaries', 'karuppatti', 'sales'],
    });
    setFormOpen(true);
  };

  const openEdit = (u: any) => {
    setEditing(u);
    setForm({
      name: u.name,
      username: u.username,
      email: u.email,
      password: '',
      role: u.role,
      status: u.status || 'ACTIVE',
      permissions: u.permissions || [],
    });
    setFormOpen(true);
  };

  const togglePermission = (key: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (editing) {
        const payload: any = {
          name: form.name,
          email: form.email,
          role: form.role,
          status: form.status,
          permissions: form.role === 'ADMIN' ? ALL_PERMISSIONS.map((p) => p.key) : form.permissions,
        };
        if (form.password.trim()) payload.password = form.password.trim();
        await api.put(`/users/${editing.id}`, payload);
        setSuccess('User account & permissions updated.');
      } else {
        await api.post('/users', {
          ...form,
          permissions: form.role === 'ADMIN' ? ALL_PERMISSIONS.map((p) => p.key) : form.permissions,
        });
        setSuccess('User account created successfully.');
      }
      setFormOpen(false);
      fetchUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (u: any) => {
    if (u.id === currentUser?.id) {
      setError('You cannot delete your own active administrator account.');
      return;
    }
    if (!confirm(`Delete user "${u.name}" (${u.username})?`)) return;
    try {
      await api.delete(`/users/${u.id}`);
      setSuccess(`User "${u.name}" removed.`);
      fetchUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (!isAdmin) {
    return (
      <AppLayout pageTitle="User Management">
        <Card className="p-12 text-center">
          <Lock className="w-10 h-10 text-[#D4A84B] mx-auto mb-3" />
          <h2 className="text-lg font-bold text-[#202B24]">Administrator Access Required</h2>
          <p className="text-sm text-[#7A857D] mt-1">
            Staff accounts cannot manage users or modify role permissions.
          </p>
        </Card>
      </AppLayout>
    );
  }

  return (
    <AppLayout pageTitle={t('users.pageTitle')}>
      <PageHeader
        title={t('users.title')}
        description={t('users.description')}
        actions={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            {t('users.addUser')}
          </Button>
        }
      />

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <Card className="overflow-hidden">
        {loading ? (
          <LoadingState message={t('users.loadingUsers')} />
        ) : users.length === 0 ? (
          <EmptyState title={t('users.noUsers')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8F7F0] text-xs uppercase text-[#7A857D] border-b border-[#E5E9E2]">
                <tr>
                  <th className="text-left px-5 py-3.5 font-semibold">{t('users.name')}</th>
                  <th className="text-left px-5 py-3.5 font-semibold">{t('users.role')}</th>
                  <th className="text-left px-5 py-3.5 font-semibold">{t('users.permissions')}</th>
                  <th className="text-center px-5 py-3.5 font-semibold">{t('common.status')}</th>
                  <th className="text-left px-5 py-3.5 font-semibold">{t('users.lastLogin')}</th>
                  <th className="text-center px-5 py-3.5 font-semibold">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E9E2]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8F7F0]/60">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#202B24]">{u.name}</p>
                      <p className="text-xs text-[#7A857D]">@{u.username} • {u.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={u.role === 'ADMIN' ? 'gold' : 'green'}>
                        <ShieldCheck className="w-3 h-3 mr-1" />
                        {tRole(u.role)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      {u.role === 'ADMIN' ? (
                        <span className="text-xs font-semibold text-[#245C3A]">{t('common.all')}</span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-md">
                          {(u.permissions || []).map((p: string) => (
                            <span key={p} className="px-2 py-0.5 text-[10px] rounded bg-[#F8F7F0] border border-[#E5E9E2] text-[#202B24] capitalize">
                              {p}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>{tStatus(u.status)}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#7A857D]">{u.lastLogin ? formatDate(u.lastLogin) : 'Never'}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button onClick={() => openEdit(u)} className="p-1.5 rounded-lg text-[#245C3A] hover:bg-[#245C3A]/10" title="Edit User & Permissions">
                          <Pencil className="w-4 h-4" />
                        </button>
                        {u.id !== currentUser?.id && (
                          <button onClick={() => handleDelete(u)} className="p-1.5 rounded-lg text-red-600 hover:bg-red-50" title="Delete User">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit User Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t('users.editUser') : t('users.addUser')}
        subtitle={t('users.description')}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('users.name')}
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label={t('users.username')}
              required
              disabled={!!editing}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="e.g. ramesh_staff"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('users.email')}
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label={t('auth.passwordLabel')}
              type="password"
              required={!editing}
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={t('auth.passwordPlaceholder')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={t('users.role')}
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as any })}
              options={[
                { value: 'STAFF', label: t('common.roleStaff') },
                { value: 'ADMIN', label: t('common.roleAdmin') },
              ]}
            />
            {editing && (
              <Select
                label={t('common.status')}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                options={[
                  { value: 'ACTIVE', label: t('common.active') },
                  { value: 'INACTIVE', label: t('common.inactive') },
                ]}
              />
            )}
          </div>

          {form.role === 'STAFF' && (
            <div className="p-4 rounded-xl bg-[#F8F7F0] border border-[#E5E9E2]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#202B24] mb-3">
                {t('users.permissions')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {ALL_PERMISSIONS.map((perm) => (
                  <label key={perm.key} className="flex items-center gap-2 text-xs text-[#202B24] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.permissions.includes(perm.key)}
                      onChange={() => togglePermission(perm.key)}
                      className="w-4 h-4 accent-[#245C3A]"
                    />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E9E2]">
            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>{t('common.cancel')}</Button>
            <Button type="submit" loading={submitting}>{t('common.save')}</Button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}

