'use client';

import { ui } from '@/components/ui';
import { addAdmin } from '../actions';
import { AdminForm } from '../admin-form';

export function AddAdminForm() {
  return (
    <AdminForm action={addAdmin} submit="เพิ่มเป็นทีมงาน">
      <label className={ui.label}>
        อีเมลของทีมงาน (ต้องสมัครสมาชิกในเว็บก่อน)
        <input name="email" type="email" required className={ui.input} />
      </label>
    </AdminForm>
  );
}
