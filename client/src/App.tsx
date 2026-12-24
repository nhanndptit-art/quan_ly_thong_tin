import { Add01Icon, ArrowDown02Icon, CheckmarkCircle02Icon, Logout01Icon, Moon02Icon, PlusSignIcon, Search01Icon, Sun02Icon, UserGroupIcon, Wallet01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { lazy, Suspense, type FormEvent, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'

import { api, formatMoney } from '@/api'
import { GlassStage } from '@/components/GlassStage'
import { GlassButton, GlassCard, GlassTabs, setGlassTempo } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { useTheme, warmTheme } from '@/theme'
import type { GlassSelectProps } from '@/components/liquid-glass/glass-select'
import type { Contact, Debt, DebtDirection, HistoryItem, Installment, InterestCycle, InterestMethod, RepaymentType, Summary, User } from '@/types'

setGlassTempo('quick')

type Page = 'dashboard' | 'contacts' | 'debts' | 'history'
type Modal = 'contact' | 'edit-contact' | 'debt' | 'payment' | 'edit-debt' | null
type ContactInput = Pick<Contact, 'name' | 'phone' | 'email' | 'note'>
type DebtInput = {
  contact_id: string
  direction: DebtDirection
  title: string
  amount: number
  due_date: string | null
  note: string
  interest_method: InterestMethod
  interest_rate: number
  interest_cycle: InterestCycle
  repayment_type: RepaymentType
  monthly_due_day?: number
  monthly_amount?: number
}
type PaymentInput = {
  amount: number
  principal_amount?: number
  interest_amount?: number
  allocation: 'principal' | 'interest' | 'split'
  installment_id: string | null
  paid_at: string
  note: string
}

// Keep this as the release source of truth; update the document title in client/index.html when bumping.
const APP_VERSION = 'v1.3'
const inputBaseClass = 'w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]'
const inputClass = `mt-1 ${inputBaseClass}`
const emptySummary: Summary = { receivable: 0, payable: 0, debt_count: 0, settled_count: 0 }

const interestOptions = [
  { value: 'none', label: 'Không lãi' },
  { value: 'simple', label: 'Lãi đơn · tính trên gốc còn lại' },
  { value: 'compound', label: 'Lãi kép · tính trên gốc và lãi chưa trả' },
]
const cycleOptions = [
  { value: 'calendar_month', label: 'Ngày đầu tháng' },
  { value: 'anniversary', label: 'Ngày kỷ niệm hàng tháng' },
]
const repaymentOptions = [
  { value: 'none', label: 'Không đặt lịch trả' },
  { value: 'due_date', label: 'Hạn tất toán một lần' },
  { value: 'monthly', label: 'Lịch trả góp hàng tháng' },
]
const directionOptions = [
  { value: 'all', label: 'Tất cả hướng nợ' },
  { value: 'owed_to_user', label: 'Người khác nợ tôi' },
  { value: 'owed_by_user', label: 'Tôi nợ người khác' },
]
const allocationOptions = [
  { value: 'principal', label: 'Trả gốc' },
  { value: 'interest', label: 'Trả lãi' },
  { value: 'split', label: 'Tự chia gốc và lãi' },
]
const historyOptions = [
  { value: 'all', label: 'Tất cả hoạt động' },
  { value: 'balance', label: 'Lịch sử biến động' },
  { value: 'payment', label: 'Thanh toán' },
]

const LazyGlassSelect = lazy(() => import('@/components/liquid-glass/glass-select').then((module) => ({ default: module.GlassSelect })))
const LazyGlassDateReel = lazy(() => import('@/components/liquid-glass/glass-date-reel').then((module) => ({ default: module.GlassDateReel })))

function SelectControl(props: GlassSelectProps) {
  return (
    <Suspense fallback={<div className={props.hideLabel ? '' : 'space-y-2'} aria-busy="true">{!props.hideLabel && <div className="text-sm font-medium">{props.label}</div>}<div className="h-12 w-full animate-pulse rounded-full bg-[var(--bg-subtle)]" /></div>}>
      <LazyGlassSelect {...props} />
    </Suspense>
  )
}

function todayString() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const dateParts = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`
}

function displayDate(value?: string | null) {
  if (!value) return 'Chưa đặt hạn'
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`)
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

function daysUntil(value: string) {
  const today = new Date(`${todayString()}T00:00:00Z`).getTime()
  const due = new Date(`${value.slice(0, 10)}T00:00:00Z`).getTime()
  return Math.ceil((due - today) / 86_400_000)
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState('test1@example.com')
  const [password, setPassword] = useState('Test1234!')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      const result = registering
        ? await api.register({ username, full_name: fullName, email, password })
        : await api.login(email, password)
      onLogin(result.user)
    } catch (error) {
      toast.error(registering ? 'Tạo tài khoản thất bại' : 'Đăng nhập thất bại', { description: error instanceof Error ? error.message : 'Vui lòng thử lại' })
    } finally {
      setBusy(false)
    }
  }

  const toggleMode = () => {
    setRegistering((current) => !current)
    setUsername('')
    setFullName('')
    setEmail('')
    setPassword('')
    setPasswordVisible(false)
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-page)] px-4">
      <GlassCard blur={4} className="w-full max-w-md rounded-3xl p-7">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-[var(--accent)]">Quanly</p>
          <span className="rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-muted)]">{APP_VERSION}</span>
        </div>
        <h1 className="mt-2 text-3xl font-semibold">{registering ? 'Tạo tài khoản' : 'Quản lý công nợ'}</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">{registering ? 'Đăng ký để bắt đầu quản lý công nợ của bạn.' : 'Theo dõi người nợ bạn và các khoản bạn cần trả.'}</p>
        <form className="mt-7 space-y-4" onSubmit={submit}>
          {registering && (
            <>
              <label className="block text-sm">Họ và tên<input className={inputClass} type="text" autoComplete="name" maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} required /></label>
              <label className="block text-sm">Tên đăng nhập<input className={inputClass} type="text" autoComplete="username" minLength={3} maxLength={32} value={username} onChange={(event) => setUsername(event.target.value)} required /></label>
            </>
          )}
          <label className="block text-sm">Email<input className={inputClass} type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <div>
            <label htmlFor="auth-password" className="block text-sm">Mật khẩu</label>
            <div className="relative mt-1">
              <input id="auth-password" className={`${inputBaseClass} pr-12`} type={passwordVisible ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} required />
              <button
                type="button"
                aria-label={passwordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={passwordVisible}
                className="absolute top-1/2 right-1 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                onClick={() => setPasswordVisible((visible) => !visible)}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                  {passwordVisible ? (
                    <>
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.2A11 11 0 0 1 12 5c5 0 8.6 2.9 10 7a10.8 10.8 0 0 1-3.1 4.7" />
                      <path d="M6.2 6.2A11 11 0 0 0 2 12c1.4 4.1 5 7 10 7a10.9 10.9 0 0 0 4.1-.8" />
                    </>
                  ) : (
                    <>
                      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </>
                  )}
                </svg>
              </button>
            </div>
          </div>
          <GlassButton type="submit" className="w-full justify-center" disabled={busy}>{busy ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}</GlassButton>
        </form>
        <button type="button" className="mt-5 min-h-11 w-full rounded-xl text-sm font-medium text-[var(--accent)] hover:bg-[var(--bg-subtle)]" onClick={toggleMode}>
          {registering ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo tài khoản'}
        </button>
        {import.meta.env.DEV && !registering && <p className="mt-2 text-center text-xs text-[var(--text-muted)]">Local seed: test1@example.com / Test1234!</p>}
        <GlassToaster title="Thông báo" />
      </GlassCard>
    </main>
  )
}

function ModalShell({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-3 sm:items-center sm:p-4" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" className="min-h-11 min-w-11 rounded-xl text-sm text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]" onClick={onClose}>Đóng</button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<Page>('dashboard')
  const [theme, setTheme] = useTheme()
  const [summary, setSummary] = useState(emptySummary)
  const [contacts, setContacts] = useState<Contact[]>([])
  const [debts, setDebts] = useState<Debt[]>([])
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [modal, setModal] = useState<Modal>(null)
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null)
  const [installments, setInstallments] = useState<Installment[]>([])
  const [query, setQuery] = useState('')
  const [directionFilter, setDirectionFilter] = useState('all')
  const [historyFilter, setHistoryFilter] = useState('all')
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const [nextSummary, nextContacts, nextDebts, nextHistory] = await Promise.all([
      api.summary(),
      api.contacts(),
      api.debts(),
      api.history(),
    ])
    setSummary(nextSummary)
    setContacts(nextContacts)
    setDebts(nextDebts)
    setHistory(nextHistory)
  }, [])

  useEffect(() => {
    api.me()
      .then((nextUser) => {
        setUser(nextUser)
        return refresh()
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [refresh])

  const filteredDebts = useMemo(() => debts.filter((debt) => (
    (directionFilter === 'all' || debt.direction === directionFilter)
    && `${debt.contact_name} ${debt.title}`.toLowerCase().includes(query.toLowerCase())
  )), [debts, directionFilter, query])

  const reload = async () => {
    try {
      await refresh()
      toast.success('Đã cập nhật dữ liệu')
    } catch (error) {
      toast.error('Không thể tải dữ liệu', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' })
    }
  }

  const clearAccountData = () => {
    setSummary(emptySummary)
    setContacts([])
    setDebts([])
    setHistory([])
    setPage('dashboard')
    setModal(null)
    setSelectedContact(null)
    setSelectedDebt(null)
    setInstallments([])
    setQuery('')
    setDirectionFilter('all')
    setHistoryFilter('all')
  }

  if (loading) return <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-page)] text-sm text-[var(--text-muted)]">Đang tải tài khoản…</div>
  if (!user) {
    return <Login onLogin={(nextUser) => {
      clearAccountData()
      setUser(nextUser)
      void refresh().catch((error: unknown) => toast.error('Không thể tải dữ liệu', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' }))
    }} />
  }

  const saveContact = async (input: ContactInput) => {
    try {
      if (modal === 'edit-contact' && selectedContact) {
        await api.updateContact(selectedContact.id, input)
      } else {
        await api.createContact(input)
      }
      setModal(null)
      setSelectedContact(null)
      await reload()
    } catch (error) {
      toast.error(modal === 'edit-contact' ? 'Không thể cập nhật danh bạ' : 'Không thể lưu danh bạ', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' })
    }
  }

  const saveDebt = async (input: DebtInput) => {
    try {
      if (modal === 'edit-debt' && selectedDebt) {
        await api.updateDebt(selectedDebt.id, input)
      } else {
        await api.createDebt(input)
      }
      setModal(null)
      await reload()
    } catch (error) {
      toast.error('Không thể lưu khoản nợ', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' })
    }
  }

  const addPayment = async (input: PaymentInput) => {
    if (!selectedDebt) return
    try {
      await api.addPayment(selectedDebt.id, input)
      setModal(null)
      await reload()
    } catch (error) {
      toast.error('Không thể lưu thanh toán', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' })
    }
  }

  const openPayment = async (debt: Debt) => {
    try {
      const debtInstallments = await api.installments(debt.id)
      setSelectedDebt(debt)
      setInstallments(debtInstallments)
      setModal('payment')
    } catch (error) {
      toast.error('Không thể tải lịch trả góp', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' })
    }
  }

  const closeModal = () => {
    setModal(null)
    setSelectedContact(null)
    setSelectedDebt(null)
    setInstallments([])
  }

  const logout = async () => {
    try {
      await api.logout()
      clearAccountData()
      setUser(null)
    } catch (error) {
      toast.error('Không thể đăng xuất', { description: error instanceof Error ? error.message : 'Lỗi máy chủ' })
    }
  }

  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  return (
    <div className="min-h-dvh bg-[var(--bg-page)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold">Quanly</p>
              <span className="rounded-md border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-muted)]">{APP_VERSION}</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">Xin chào, {user.full_name}</p>
          </div>
          <div className="order-3 flex w-full justify-center md:order-2 md:w-auto">
            <GlassTabs
              aria-label="Điều hướng"
              size="md"
              value={page}
              onValueChange={(value) => setPage(value as Page)}
              options={[
                { value: 'dashboard', label: 'Tổng quan' },
                { value: 'contacts', label: 'Danh bạ' },
                { value: 'debts', label: 'Khoản nợ' },
                { value: 'history', label: 'Lịch sử' },
              ]}
            />
          </div>
          <div className="order-2 flex items-center gap-2 md:order-3">
            <GlassButton size="md" aria-label="Chuyển theme" icon={<HugeiconsIcon icon={theme === 'dark' ? Sun02Icon : Moon02Icon} />} onPointerEnter={warmTheme} onClick={(event) => setTheme(nextTheme, event.currentTarget)} />
            <GlassButton size="md" aria-label="Đăng xuất" icon={<HugeiconsIcon icon={Logout01Icon} />} onClick={() => void logout()} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-9">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {page === 'dashboard' ? 'Tổng quan công nợ' : page === 'contacts' ? 'Danh bạ của tôi' : page === 'debts' ? 'Các khoản nợ' : 'Lịch sử biến động'}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">Quản lý khoản người khác nợ bạn và khoản bạn đang nợ.</p>
          </div>
          {page === 'contacts' ? (
            <GlassButton size="md" icon={<HugeiconsIcon icon={Add01Icon} />} onClick={() => setModal('contact')}>Thêm danh bạ</GlassButton>
          ) : page === 'debts' || page === 'dashboard' ? (
            <GlassButton size="md" icon={<HugeiconsIcon icon={PlusSignIcon} />} onClick={() => setModal('debt')}>Thêm khoản nợ</GlassButton>
          ) : null}
        </div>

        {page === 'dashboard' && <Dashboard summary={summary} debts={debts} onPay={(debt) => void openPayment(debt)} onEdit={(debt) => { setSelectedDebt(debt); setModal('edit-debt') }} />}
        {page === 'contacts' && (
          <Contacts
            contacts={contacts}
            query={query}
            setQuery={setQuery}
            onAdd={() => setModal('contact')}
            onEdit={(contact) => { setSelectedContact(contact); setModal('edit-contact') }}
          />
        )}
        {page === 'debts' && (
          <DebtList
            debts={filteredDebts}
            query={query}
            setQuery={setQuery}
            directionFilter={directionFilter}
            setDirectionFilter={setDirectionFilter}
            onPay={(debt) => void openPayment(debt)}
            onEdit={(debt) => { setSelectedDebt(debt); setModal('edit-debt') }}
          />
        )}
        {page === 'history' && <ActivityList history={history} query={query} setQuery={setQuery} filter={historyFilter} setFilter={setHistoryFilter} />}
      </main>

      <footer className="border-t border-[var(--border-hairline)] py-4 text-center text-xs text-[var(--text-muted)]">Quanly · Xdev · ver-{APP_VERSION.slice(1)}</footer>

      {(modal === 'contact' || (modal === 'edit-contact' && selectedContact)) && (
        <ModalShell title={modal === 'contact' ? 'Thêm người vào danh bạ' : 'Chỉnh sửa danh bạ'} onClose={closeModal}>
          <ContactForm
            key={modal === 'edit-contact' ? selectedContact?.id : 'new-contact'}
            contact={modal === 'edit-contact' ? selectedContact ?? undefined : undefined}
            onSubmit={saveContact}
          />
        </ModalShell>
      )}

      {modal === 'debt' && (
        <ModalShell title="Thêm khoản nợ" onClose={closeModal}>
          <DebtForm contacts={contacts} onSubmit={saveDebt} />
        </ModalShell>
      )}

      {modal === 'edit-debt' && selectedDebt && (
        <ModalShell title={`Điều chỉnh · ${selectedDebt.contact_name}`} onClose={closeModal}>
          <DebtForm contacts={contacts} debt={selectedDebt} onSubmit={saveDebt} />
        </ModalShell>
      )}

      {modal === 'payment' && selectedDebt && (
        <ModalShell title={`Ghi nhận thanh toán · ${selectedDebt.contact_name}`} onClose={closeModal}>
          <PaymentForm debt={selectedDebt} installments={installments} onSubmit={addPayment} />
        </ModalShell>
      )}

      <GlassToaster title="Thông báo" />
    </div>
  )
}

function ContactForm({ contact, onSubmit }: { contact?: Contact; onSubmit: (input: ContactInput) => Promise<void> }) {
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await onSubmit({
        name: String(form.get('name') ?? '').trim(),
        phone: String(form.get('phone') ?? '').trim() || null,
        email: String(form.get('email') ?? '').trim() || null,
        note: String(form.get('note') ?? '').trim() || null,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-3" onSubmit={(event) => void submit(event)}>
      <label className="block text-sm">Tên<input name="name" className={inputClass} defaultValue={contact?.name ?? ''} required /></label>
      <label className="block text-sm">Điện thoại<input name="phone" type="tel" className={inputClass} defaultValue={contact?.phone ?? ''} /></label>
      <label className="block text-sm">Email<input name="email" type="email" className={inputClass} defaultValue={contact?.email ?? ''} /></label>
      <label className="block text-sm">Ghi chú<textarea name="note" className={inputClass} rows={2} defaultValue={contact?.note ?? ''} /></label>
      <GlassButton type="submit" className="mt-2 w-full justify-center" disabled={busy}>
        {busy ? 'Đang lưu…' : contact ? 'Lưu thay đổi' : 'Lưu danh bạ'}
      </GlassButton>
    </form>
  )
}

function DebtForm({ contacts, debt, onSubmit }: { contacts: Contact[]; debt?: Debt; onSubmit: (input: DebtInput) => Promise<void> }) {
  const [contactId, setContactId] = useState(debt?.contact_id ?? contacts[0]?.id ?? '')
  const [direction, setDirection] = useState<DebtDirection>(debt?.direction ?? 'owed_to_user')
  const [interestMethod, setInterestMethod] = useState<InterestMethod>(debt?.interest_method ?? 'none')
  const [interestRate, setInterestRate] = useState(debt?.interest_rate || 0.5)
  const [interestCycle, setInterestCycle] = useState<InterestCycle>(debt?.interest_cycle ?? 'calendar_month')
  const [repaymentType, setRepaymentType] = useState<RepaymentType>(debt?.repayment_type ?? 'none')
  const [dueDate, setDueDate] = useState(debt?.repayment_type === 'due_date' ? debt.due_date ?? '' : '')
  const [monthlyDay, setMonthlyDay] = useState(debt?.monthly_due_day ?? Number(todayString().slice(-2)))
  const [monthlyAmount, setMonthlyAmount] = useState(debt?.monthly_amount ?? 0)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await onSubmit({
        contact_id: contactId,
        direction,
        title: String(form.get('title') ?? '').trim(),
        amount: debt?.amount ?? Number(form.get('amount')),
        due_date: repaymentType === 'due_date' ? dueDate : null,
        note: String(form.get('note') ?? ''),
        interest_method: interestMethod,
        interest_rate: interestMethod === 'none' ? 0 : interestRate,
        interest_cycle: interestCycle,
        repayment_type: repaymentType,
        monthly_due_day: repaymentType === 'monthly' ? monthlyDay : undefined,
        monthly_amount: repaymentType === 'monthly' ? monthlyAmount : undefined,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      {!debt && (
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectControl label="Người liên quan" value={contactId} onValueChange={(value) => setContactId(value ?? '')} options={contacts.map((contact) => ({ value: contact.id, label: contact.name }))} className="!w-full" />
          <SelectControl label="Chiều khoản nợ" value={direction} onValueChange={(value) => setDirection((value as DebtDirection) ?? 'owed_to_user')} options={[{ value: 'owed_to_user', label: 'Người khác nợ tôi' }, { value: 'owed_by_user', label: 'Tôi nợ người khác' }]} className="!w-full" />
        </div>
      )}
      {debt && <p className="text-sm text-[var(--text-secondary)]">{debt.direction === 'owed_to_user' ? 'Người khác nợ tôi' : 'Tôi nợ người khác'} · {debt.contact_name}</p>}
      <label className="block text-sm">Tên khoản nợ<input name="title" className={inputClass} defaultValue={debt?.title} required /></label>
      {!debt && <label className="block text-sm">Số tiền gốc (VND)<input name="amount" type="number" min="1" step="1" className={inputClass} required /></label>}
      {debt && (
        <div className="grid gap-2 rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm sm:grid-cols-2">
          <p>Gốc còn: <strong>{formatMoney(debt.principal_remaining)}</strong></p>
          <p>Lãi còn: <strong>{formatMoney(debt.interest_remaining)}</strong></p>
          <p className="sm:col-span-2">Tổng còn: <strong>{formatMoney(debt.remaining_amount)}</strong></p>
        </div>
      )}

      <section className="space-y-3 rounded-2xl border border-[var(--border-hairline)] p-4">
        <h3 className="font-medium">Lãi hàng tháng</h3>
        <SelectControl label="Cách tính lãi" value={interestMethod} onValueChange={(value) => setInterestMethod((value as InterestMethod) ?? 'none')} options={interestOptions} className="!w-full" />
        {interestMethod !== 'none' && (
          <>
            <label className="block text-sm">Lãi suất (% mỗi tháng)
              <input className={inputClass} type="number" min="0.1" max="100" step="0.1" value={interestRate} onChange={(event) => setInterestRate(Number(event.target.value))} required />
            </label>
            <SelectControl label="Ngày cộng lãi" value={interestCycle} onValueChange={(value) => setInterestCycle((value as InterestCycle) ?? 'calendar_month')} options={cycleOptions} className="!w-full" />
            <p className="text-xs leading-5 text-[var(--text-muted)]">
              {interestCycle === 'calendar_month'
                ? 'Cộng đủ một kỳ vào ngày đầu tháng kế tiếp; không tính lãi lẻ theo ngày.'
                : 'Cộng mỗi tháng vào ngày bắt đầu; ngày 29–31 sẽ lùi về ngày cuối tháng.'}
              {' '}Tiền lãi được làm tròn đến đồng mỗi kỳ. Thay đổi lãi suất chỉ áp dụng cho kỳ tiếp theo.
            </p>
          </>
        )}
        {interestMethod === 'none' && <p className="text-xs text-[var(--text-muted)]">Khoản nợ được tạo mới mặc định không lãi. Bật lãi sau này không tính hồi tố.</p>}
      </section>

      <section className="space-y-3 rounded-2xl border border-[var(--border-hairline)] p-4">
        <h3 className="font-medium">Lịch trả</h3>
        <SelectControl
          label="Hình thức trả nợ"
          value={repaymentType}
          onValueChange={(value) => {
            const nextType = (value as RepaymentType) ?? 'none'
            setRepaymentType(nextType)
            if (nextType === 'due_date' && !dueDate) setDueDate(todayString())
          }}
          options={repaymentOptions}
          className="!w-full"
        />
        {repaymentType === 'due_date' && (
          <DateField label="Hạn tất toán" value={dueDate} onChange={setDueDate} required />
        )}
        {repaymentType === 'monthly' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectControl
                label="Ngày đến hạn hàng tháng"
                value={String(monthlyDay)}
                onValueChange={(value) => setMonthlyDay(Number(value ?? 1))}
                options={Array.from({ length: 31 }, (_, index) => ({ value: String(index + 1), label: `Ngày ${index + 1}` }))}
                className="!w-full"
              />
              <label className="block text-sm">Số tiền dự kiến mỗi tháng (VND)
                <input className={inputClass} type="number" min="1" step="1" value={monthlyAmount || ''} onChange={(event) => setMonthlyAmount(Number(event.target.value))} required />
              </label>
            </div>
            <p className="text-xs leading-5 text-[var(--text-muted)]">Lịch góp chỉ là kế hoạch nhắc hạn, không tự ghi nhận giao dịch. Mỗi kỳ sẽ hiện sắp đến hạn, đến hạn hoặc quá hạn; trả một phần vẫn giữ phần còn thiếu ở kỳ đó.</p>
          </>
        )}
      </section>

      <label className="block text-sm">Ghi chú<textarea name="note" className={inputClass} rows={2} defaultValue={debt?.note ?? ''} /></label>
      <GlassButton type="submit" className="w-full justify-center" disabled={busy || (!debt && !contacts.length)}>
        {busy ? 'Đang lưu…' : debt ? 'Lưu điều chỉnh' : 'Lưu khoản nợ'}
      </GlassButton>
    </form>
  )
}

function DateField({ label, value, onChange, required = false }: { label: string; value: string; onChange: (value: string) => void; required?: boolean }) {
  return (
    <div>
      <p className="mb-1 text-sm">{label}</p>
      <Suspense fallback={<div className="h-12 w-full animate-pulse rounded-xl bg-[var(--bg-subtle)]" aria-busy="true" />}>
        <LazyGlassDateReel mode="date" value={value || null} onValueChange={(next) => onChange(next ?? '')} required={required} locale="vi-VN" className="w-full" />
      </Suspense>
    </div>
  )
}

function PaymentForm({ debt, installments, onSubmit }: { debt: Debt; installments: Installment[]; onSubmit: (input: PaymentInput) => Promise<void> }) {
  const [allocation, setAllocation] = useState<PaymentInput['allocation']>('principal')
  const [installmentId, setInstallmentId] = useState('')
  const [amount, setAmount] = useState('')
  const [principalAmount, setPrincipalAmount] = useState('')
  const [interestAmount, setInterestAmount] = useState('')
  const [paidAt, setPaidAt] = useState(todayString())
  const [busy, setBusy] = useState(false)
  const linkedInstallment = installments.find((installment) => installment.id === installmentId)
  const total = allocation === 'split' ? Number(principalAmount || 0) + Number(interestAmount || 0) : Number(amount || 0)
  const cap = allocation === 'interest'
    ? Math.min(debt.interest_remaining, linkedInstallment?.remaining_amount ?? Number.MAX_SAFE_INTEGER)
    : allocation === 'principal'
      ? Math.min(debt.principal_remaining, linkedInstallment?.remaining_amount ?? Number.MAX_SAFE_INTEGER)
      : linkedInstallment?.remaining_amount ?? debt.remaining_amount

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    try {
      await onSubmit({
        amount: total,
        allocation,
        principal_amount: allocation === 'split' ? Number(principalAmount) : undefined,
        interest_amount: allocation === 'split' ? Number(interestAmount) : undefined,
        installment_id: installmentId || null,
        paid_at: paidAt,
        note: String(new FormData(event.currentTarget).get('note') ?? ''),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)}>
      <div className="grid gap-2 rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm sm:grid-cols-2">
        <p>Gốc còn: <strong>{formatMoney(debt.principal_remaining)}</strong></p>
        <p>Lãi còn: <strong>{formatMoney(debt.interest_remaining)}</strong></p>
        <p className="sm:col-span-2">Tổng còn: <strong>{formatMoney(debt.remaining_amount)}</strong></p>
      </div>
      <SelectControl label="Phân bổ thanh toán" value={allocation} onValueChange={(value) => setAllocation((value as PaymentInput['allocation']) ?? 'principal')} options={[
        ...allocationOptions.map((option) => ({ ...option, disabled: option.value === 'interest' && debt.interest_remaining === 0 })),
      ]} className="!w-full" />
      {installments.length > 0 && (
        <div className="space-y-2">
          <SelectControl
            label="Kỳ góp được thanh toán (không bắt buộc)"
            value={installmentId}
            onValueChange={(value) => setInstallmentId(value ?? '')}
            options={[
              { value: '', label: 'Không gắn với kỳ góp' },
              ...installments.map((installment) => ({
                value: installment.id,
                label: `${installment.period_key} · hạn ${displayDate(installment.due_date)} · còn ${formatMoney(installment.remaining_amount)}`,
              })),
            ]}
            className="!w-full"
          />
          <p className="text-xs text-[var(--text-muted)]">Trả một phần sẽ giảm số đã trả của kỳ đã chọn; phần thiếu vẫn hiện đến hạn/quá hạn.</p>
        </div>
      )}
      {allocation === 'split' ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">Trả vào gốc (VND)
              <input className={inputClass} type="number" min="0" max={debt.principal_remaining} step="1" value={principalAmount} onChange={(event) => setPrincipalAmount(event.target.value)} required />
            </label>
            <label className="block text-sm">Trả vào lãi (VND)
              <input className={inputClass} type="number" min="0" max={debt.interest_remaining} step="1" value={interestAmount} onChange={(event) => setInterestAmount(event.target.value)} required />
            </label>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">Tổng thanh toán: <strong>{formatMoney(total)}</strong></p>
        </>
      ) : (
        <label className="block text-sm">Số tiền thanh toán (VND)
          <input className={inputClass} type="number" min="1" max={cap} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} required />
        </label>
      )}
      <DateField label="Ngày thanh toán" value={paidAt} onChange={setPaidAt} required />
      <label className="block text-sm">Ghi chú<textarea name="note" className={inputClass} rows={2} /></label>
      <GlassButton type="submit" className="w-full justify-center" disabled={busy || total <= 0 || total > cap}>
        {busy ? 'Đang lưu…' : `Lưu thanh toán · ${formatMoney(total)}`}
      </GlassButton>
    </form>
  )
}

function Dashboard({ summary, debts, onPay, onEdit }: { summary: Summary; debts: Debt[]; onPay: (debt: Debt) => void; onEdit: (debt: Debt) => void }) {
  const net = summary.receivable - summary.payable
  const active = debts.filter((debt) => debt.status !== 'settled' && debt.status !== 'cancelled').slice(0, 5)
  return (
    <div className="view-enter flex flex-col gap-6">
      <GlassStage className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Metric icon={ArrowDown02Icon} label="Người khác nợ tôi" value={summary.receivable} tone="positive" />
          <Metric icon={Wallet01Icon} label="Tôi nợ người khác" value={summary.payable} tone="warning" />
          <Metric icon={CheckmarkCircle02Icon} label="Tổng kết ròng" value={net} tone={net >= 0 ? 'accent' : 'danger'} />
        </div>
      </GlassStage>
      <section>
        <div className="mb-3 flex justify-between"><h2 className="font-semibold">Khoản nợ cần xử lý</h2><span className="font-mono text-xs text-[var(--text-muted)]">{summary.debt_count} khoản</span></div>
        <DebtCards debts={active} onPay={onPay} onEdit={onEdit} compact />
      </section>
    </div>
  )
}

function Metric({ icon, label, value, tone }: { icon: typeof Wallet01Icon; label: string; value: number; tone: 'positive' | 'warning' | 'accent' | 'danger' }) {
  const color = {
    positive: 'text-[var(--positive)] bg-[var(--positive-soft)]',
    warning: 'text-[var(--warning)] bg-[var(--warning-soft)]',
    accent: 'text-[var(--accent)] bg-[var(--accent-soft)]',
    danger: 'text-[var(--danger)] bg-[var(--danger-soft)]',
  }[tone]
  return (
    <GlassCard blur={4} className="rounded-2xl p-5">
      <span className={`flex size-9 items-center justify-center rounded-full ${color}`}><HugeiconsIcon icon={icon} className="size-4" /></span>
      <p className="mt-5 text-sm text-[var(--text-secondary)]">{label}</p>
      <p className={`mt-1 font-mono text-2xl font-semibold ${color.split(' ')[0]}`}>{formatMoney(value)}</p>
    </GlassCard>
  )
}

function Contacts({ contacts, query, setQuery, onAdd, onEdit }: {
  contacts: Contact[]
  query: string
  setQuery: (value: string) => void
  onAdd: () => void
  onEdit: (contact: Contact) => void
}) {
  const filtered = contacts.filter((contact) => `${contact.name} ${contact.email ?? ''} ${contact.phone ?? ''}`.toLowerCase().includes(query.toLowerCase()))
  return (
    <div className="view-enter">
      <Search value={query} onChange={setQuery} placeholder="Tìm danh bạ…" />
      {filtered.length === 0 ? <Empty text="Chưa có người trong danh bạ." action="Thêm danh bạ" onAction={onAdd} /> : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((contact) => (
            <article key={contact.id} className="interactive-row rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"><HugeiconsIcon icon={UserGroupIcon} className="size-5" /></span>
                  <div className="min-w-0">
                    <h2 className="break-words font-semibold">{contact.name}</h2>
                    <p className="mt-1 break-words text-sm text-[var(--text-secondary)]">{contact.phone || contact.email || 'Chưa có liên hệ'}</p>
                    <p className="mt-2 break-words text-xs text-[var(--text-muted)]">{contact.note || 'Chưa có ghi chú'}</p>
                  </div>
                </div>
                <GlassButton size="sm" className="shrink-0" onClick={() => onEdit(contact)}>Chỉnh sửa</GlassButton>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function DebtList({ debts, query, setQuery, directionFilter, setDirectionFilter, onPay, onEdit }: {
  debts: Debt[]
  query: string
  setQuery: (value: string) => void
  directionFilter: string
  setDirectionFilter: (value: string) => void
  onPay: (debt: Debt) => void
  onEdit: (debt: Debt) => void
}) {
  return (
    <div className="view-enter">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_18rem]">
        <Search value={query} onChange={setQuery} placeholder="Tìm khoản nợ…" />
        <SelectControl label="Lọc hướng nợ" hideLabel value={directionFilter} onValueChange={(value) => setDirectionFilter(value ?? 'all')} options={directionOptions} className="!w-full" />
      </div>
      {debts.length === 0 ? <Empty text="Không có khoản nợ phù hợp." /> : <DebtCards debts={debts} onPay={onPay} onEdit={onEdit} />}
    </div>
  )
}

function DebtCards({ debts, onPay, onEdit, compact = false }: { debts: Debt[]; onPay: (debt: Debt) => void; onEdit: (debt: Debt) => void; compact?: boolean }) {
  if (!debts.length) return <Empty text="Chưa có khoản nợ cần xử lý." />
  return (
    <div className={`${compact ? '' : 'mt-4'} space-y-3`}>
      {debts.map((debt) => {
        const scheduleDate = debt.next_installment_due_date ?? (debt.repayment_type === 'due_date' ? debt.due_date : null)
        const scheduleStatus = debt.next_installment_status ?? (scheduleDate && debt.remaining_amount > 0
          ? scheduleDate < todayString() ? 'overdue' : scheduleDate === todayString() ? 'due' : 'upcoming'
          : null)
        return (
          <article key={debt.id} className="interactive-row rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${debt.direction === 'owed_to_user' ? 'bg-[var(--positive-soft)] text-[var(--positive)]' : 'bg-[var(--warning-soft)] text-[var(--warning)]'}`}>
                    {debt.direction === 'owed_to_user' ? 'Người khác nợ tôi' : 'Tôi nợ người khác'}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">{debt.contact_name}</span>
                </div>
                <h2 className="mt-2 font-semibold">{debt.title}</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {debt.interest_method === 'none' ? 'Không lãi' : `${debt.interest_method === 'simple' ? 'Lãi đơn' : 'Lãi kép'} ${debt.interest_rate}%/tháng`}
                  {debt.repayment_type === 'monthly' && debt.monthly_due_day ? ` · Góp ngày ${debt.monthly_due_day}, ${formatMoney(debt.monthly_amount ?? 0)}/tháng` : ''}
                  {debt.note ? ` · ${debt.note}` : ''}
                </p>
                {scheduleDate && (
                  <p className={`mt-1 text-xs ${scheduleStatus === 'overdue' ? 'text-[var(--danger)]' : scheduleStatus === 'due' ? 'text-[var(--warning)]' : 'text-[var(--text-muted)]'}`}>
                    {debt.repayment_type === 'monthly' ? 'Kỳ góp' : 'Hạn trả'}: {displayDate(scheduleDate)}
                    {scheduleStatus === 'overdue' ? ' · Quá hạn' : scheduleStatus === 'due' ? ' · Đến hạn' : scheduleStatus === 'upcoming' ? ` · ${daysUntil(scheduleDate) <= 7 ? 'Sắp đến hạn' : 'Chưa đến hạn'}` : ''}
                    {debt.repayment_type === 'monthly' && debt.next_installment_amount ? ` · Đã trả ${formatMoney(debt.next_installment_paid_amount ?? 0)} / ${formatMoney(debt.next_installment_amount)}` : ''}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="font-mono text-lg font-semibold">{formatMoney(debt.remaining_amount)}</p>
                <p className="text-xs text-[var(--text-muted)]">Gốc {formatMoney(debt.principal_remaining)} · Lãi {formatMoney(debt.interest_remaining)}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="h-1.5 min-w-24 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div className={`h-full rounded-full ${debt.status === 'settled' ? 'bg-[var(--positive)]' : 'bg-[var(--accent)]'}`} style={{ width: `${debt.progress_percent}%` }} />
              </div>
              <span className="font-mono text-xs text-[var(--text-muted)]">{debt.progress_percent}%</span>
              {debt.status !== 'settled' && debt.status !== 'cancelled' && <GlassButton size="md" className="shrink-0" onClick={() => onPay(debt)}>Ghi thanh toán</GlassButton>}
              {!compact && <GlassButton size="md" className="shrink-0" onClick={() => onEdit(debt)}>Điều chỉnh</GlassButton>}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function ActivityList({ history, query, setQuery, filter, setFilter }: {
  history: HistoryItem[]
  query: string
  setQuery: (value: string) => void
  filter: string
  setFilter: (value: string) => void
}) {
  const visible = useMemo(() => history.filter((event) => {
    const matchesText = `${event.contact_name} ${event.title} ${event.note ?? ''}`.toLowerCase().includes(query.toLowerCase())
    const matchesFilter = filter === 'all'
      || (filter === 'payment' && event.event_type === 'payment')
      || (filter === 'balance' && ['debt_created', 'interest_accrual', 'payment'].includes(event.event_type))
    return matchesText && matchesFilter
  }), [history, query, filter])

  return (
    <div className="view-enter">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_18rem]">
        <Search value={query} onChange={setQuery} placeholder="Tìm lịch sử…" />
        <SelectControl label="Loại lịch sử" hideLabel value={filter} onValueChange={(value) => setFilter(value ?? 'all')} options={historyOptions} className="!w-full" />
      </div>
      {visible.length === 0 ? <Empty text="Chưa có biến động phù hợp." /> : (
        <div className="mt-4 space-y-3">
          {visible.map((event) => <ActivityCard key={event.id} event={event} />)}
        </div>
      )}
    </div>
  )
}

function ActivityCard({ event }: { event: HistoryItem }) {
  const title = {
    debt_created: 'Ghi nhận khoản nợ',
    interest_accrual: 'Cộng lãi tháng',
    payment: 'Thanh toán',
    interest_settings_changed: 'Điều chỉnh lãi',
    repayment_plan_changed: 'Điều chỉnh lịch trả',
  }[event.event_type]
  const change = event.event_type === 'interest_accrual'
    ? `+${formatMoney(event.amount)}`
    : event.event_type === 'payment'
      ? `−${formatMoney(event.amount)}`
      : event.event_type === 'debt_created' ? formatMoney(event.amount) : null
  return (
    <article className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--accent)]">{title}</span>
            <span className="text-xs text-[var(--text-muted)]">{displayDate(event.occurred_at)}</span>
            <span className="text-xs text-[var(--text-muted)]">{event.contact_name}</span>
          </div>
          <h2 className="mt-2 font-medium">{event.title}</h2>
          {event.event_type === 'payment' && (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Gốc {formatMoney(event.principal_amount ?? Math.max(0, -event.principal_delta))} · Lãi {formatMoney(event.interest_amount ?? Math.max(0, -event.interest_delta))}
              {event.installment_due_date ? ` · Kỳ hạn ${displayDate(event.installment_due_date)}` : ''}
            </p>
          )}
          {event.event_type === 'interest_accrual' && event.interest_rate_tenths !== null && event.interest_rate_tenths !== undefined && (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">Lãi suất {event.interest_rate_tenths / 10}% · kỳ {event.period_key}</p>
          )}
          {event.note && event.event_type !== 'debt_created' && <p className="mt-1 text-xs text-[var(--text-muted)]">{event.note}</p>}
        </div>
        {change && <p className={`font-mono text-base font-semibold ${event.event_type === 'interest_accrual' ? 'text-[var(--warning)]' : event.event_type === 'payment' ? 'text-[var(--positive)]' : ''}`}>{change}</p>}
      </div>
      {event.event_type !== 'interest_settings_changed' && event.event_type !== 'repayment_plan_changed' && (
        <p className="mt-3 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]">
          Sau biến động · Gốc {formatMoney(event.principal_after)} · Lãi {formatMoney(event.interest_after)}
        </p>
      )}
    </article>
  )
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="relative block h-12 w-full">
      <span className="sr-only">{placeholder}</span>
      <HugeiconsIcon icon={Search01Icon} className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-[var(--text-muted)]" />
      <input className={`${inputBaseClass} block h-full pl-10`} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  )
}

function Empty({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mt-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center text-sm text-[var(--text-secondary)]">
      <p>{text}</p>
      {action && onAction && <GlassButton className="mt-4" onClick={onAction}>{action}</GlassButton>}
    </div>
  )
}

export default App
