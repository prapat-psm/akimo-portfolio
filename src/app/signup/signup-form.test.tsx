import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const signUpEmail = vi.fn();
const getSession = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock('@/lib/auth-client', () => ({
  authClient: { signUp: { email: (...a: unknown[]) => signUpEmail(...a) }, getSession: () => getSession() },
}));

const { SignupForm } = await import('./signup-form');

function fill(password: string, confirm: string) {
  fireEvent.change(screen.getByLabelText('ชื่อ'), { target: { value: 'Somchai' } });
  fireEvent.change(screen.getByLabelText('นามสกุล'), { target: { value: 'Jaidee' } });
  fireEvent.change(screen.getByLabelText('อีเมล'), { target: { value: 's@example.com' } });
  fireEvent.change(screen.getByLabelText(/^รหัสผ่าน/), { target: { value: password } });
  fireEvent.change(screen.getByLabelText('ยืนยันรหัสผ่าน'), { target: { value: confirm } });
  fireEvent.submit(screen.getByRole('button', { name: 'สมัครสมาชิก' }));
}

describe('SignupForm', () => {
  beforeEach(() => {
    signUpEmail.mockReset();
    getSession.mockReset();
  });

  it('stops when the two passwords differ', async () => {
    render(<SignupForm next="/account" />);
    fill('password1', 'password2');
    expect(await screen.findByRole('alert')).toHaveTextContent('ไม่ตรงกัน');
    expect(signUpEmail).not.toHaveBeenCalled();
  });

  it('sends "First Last" as the name and asks to verify the email when there is no session yet', async () => {
    signUpEmail.mockResolvedValue({ error: null });
    getSession.mockResolvedValue({ data: null });
    render(<SignupForm next="/account" />);
    fill('password1', 'password1');
    await waitFor(() =>
      expect(signUpEmail).toHaveBeenCalledWith(
        expect.objectContaining({ email: 's@example.com', name: 'Somchai Jaidee', callbackURL: '/account' }),
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('ยืนยัน');
  });
});
