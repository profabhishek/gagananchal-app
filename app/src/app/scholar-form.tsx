import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Button, Card, errorText, Field, fieldErrors, formStyles as styles, inputStyle, Row, SelectButton, type Errors } from '@/components/form-ui';
import { AttachIcon, CheckIcon, ChevronDown, CloseIcon, RefreshIcon } from '@/components/icons';
import { ScreenHeader } from '@/components/screen-header';
import { SelectSheet } from '@/components/select-sheet';
import { useAuth } from '@/lib/auth';
import {
  checkMobile,
  EMAIL_RE,
  formApi,
  humanBytes,
  readLastSubmission,
  saveLastSubmission,
  type Captcha,
  type FormConfig,
  type PickedFile,
  type Submitted,
} from '@/lib/form-api';
import { splitPhone } from '@/lib/phone';
import { ApiError } from '@/lib/http';
import { useEntries } from '@/lib/contributions';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

type Step = 'email' | 'otp' | 'form' | 'done';
const OTHER = '__other';
const TYPES: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

/** The Hindi scholars' information form, the same as https://iccr.gov.in/gaganchal_form/ but native. */
export default function ScholarFormScreen() {
  const { theme, t } = useSettings();
  const { sections } = useEntries();
  const [config, setConfig] = useState<FormConfig | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [pendingToken, setPendingToken] = useState('');
  const [verifiedToken, setVerifiedToken] = useState('');
  const [done, setDone] = useState<Submitted | null>(null);
  const [last, setLast] = useState<Submitted | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // state is only set when a request finishes (promise callbacks)
  const fetchConfig = useCallback(
    () =>
      formApi.config().then(
        (c) => {
          setConfig(c);
          setLoadError(null);
        },
        (e: unknown) => setLoadError(errorText(e, t)),
      ),
    [t],
  );
  const load = () => {
    setLoadError(null);
    fetchConfig();
  };

  useEffect(() => {
    fetchConfig();
    readLastSubmission().then(setLast);
  }, [fetchConfig]);

  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const restart = () => {
    setStep('email');
    setPendingToken('');
    setVerifiedToken('');
    toTop();
  };

  let body: ReactNode;
  if (!sections.scholar_form && step === 'email') {
    body = <Text style={[styles.lead, { color: theme.muted, textAlign: 'center', marginTop: 40 }]}>{t('formClosed')}</Text>;
  } else if (!config) {
    body = loadError ? (
      <View style={styles.center}>
        <Text style={[styles.lead, { color: theme.muted, textAlign: 'center' }]}>{loadError}</Text>
        <Button theme={theme} label={t('retry')} onPress={load} />
      </View>
    ) : (
      <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
    );
  } else if (!config.open && step !== 'done') {
    body = (
      <Card theme={theme}>
        <Text style={[styles.h2, { color: theme.ink }]}>{t('formClosed')}</Text>
        <Text style={[styles.lead, { color: theme.muted }]}>{config.closed_message}</Text>
      </Card>
    );
  } else if (step === 'email') {
    body = (
      <EmailStep
        initialEmail={email}
        onSent={(e, token) => {
          setEmail(e);
          setPendingToken(token);
          setStep('otp');
        }}
      />
    );
  } else if (step === 'otp') {
    body = (
      <OtpStep
        email={email}
        pendingToken={pendingToken}
        resendSeconds={config.otp_resend_seconds}
        onPendingToken={setPendingToken}
        onVerified={(token) => {
          setVerifiedToken(token);
          setStep('form');
          toTop();
        }}
        onDuplicate={(s) => {
          setDone(s);
          setStep('done');
        }}
        onChangeEmail={restart}
      />
    );
  } else if (step === 'form') {
    body = (
      <DetailsStep
        config={config}
        email={email}
        verifiedToken={verifiedToken}
        onRestart={restart}
        onError={toTop}
        onDone={(s) => {
          setDone(s);
          setLast(s);
          saveLastSubmission(s);
          setStep('done');
          toTop();
        }}
      />
    );
  } else if (done) {
    body = <DoneStep result={done} onNew={restart} />;
  }

  const stepIndex = step === 'email' || step === 'otp' ? 0 : step === 'form' ? 1 : 2;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={t('formTitle')} />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 680, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        {step !== 'done' && <Text style={[styles.intro, { color: theme.muted }]}>{t('formIntro')}</Text>}
        {config?.open !== false && (
          <View style={styles.steps}>
            {(['stepEmail', 'stepForm', 'stepDone'] as const).map((k, i) => (
              <View key={k} style={styles.stepItem}>
                <View style={[styles.stepDot, { backgroundColor: i <= stepIndex ? theme.primary : theme.line }]}>
                  {i < stepIndex ? <CheckIcon size={13} color={theme.onPrimary} /> : <Text style={[styles.stepNo, { color: i <= stepIndex ? theme.onPrimary : theme.muted }]}>{i + 1}</Text>}
                </View>
                <Text style={[styles.stepLabel, { color: i === stepIndex ? theme.ink : theme.muted }]} numberOfLines={1}>
                  {t(k)}
                </Text>
              </View>
            ))}
          </View>
        )}
        {last && step === 'email' && (
          <View style={[styles.lastBox, { borderColor: theme.line, backgroundColor: theme.surface }]}>
            <Text style={[styles.small, { color: theme.muted }]}>{t('lastSubmission')}</Text>
            <Text selectable style={[styles.lastReg, { color: theme.primary }]}>
              {last.reg_no}
            </Text>
            <Text style={[styles.small, { color: theme.muted }]}>
              {last.email} · {last.submitted_on}
            </Text>
          </View>
        )}
        {body}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------- step 1: e-mail + CAPTCHA ---------- */

function EmailStep({ initialEmail, onSent }: { initialEmail: string; onSent: (email: string, pendingToken: string) => void }) {
  const { theme, t } = useSettings();
  const { user } = useAuth();
  const [email, setEmail] = useState(initialEmail || user?.email || '');
  const [captcha, setCaptcha] = useState<Captcha | null>(null);
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const fetchCaptcha = useCallback(
    () => formApi.captcha().then(setCaptcha, (e: unknown) => setErrors({ captcha: errorText(e, t) })),
    [t],
  );
  const newCaptcha = () => {
    setCaptcha(null);
    setCode('');
    fetchCaptcha();
  };

  useEffect(() => {
    fetchCaptcha();
  }, [fetchCaptcha]);

  const send = async () => {
    const e = email.trim().toLowerCase();
    const errs: Errors = {};
    if (!EMAIL_RE.test(e) || e.length > 190) errs.email = t('invalidEmail');
    if (!/^[A-Za-z0-9]+$/.test(code.trim())) errs.captcha = t('enterCaptcha');
    setErrors(errs);
    if (Object.keys(errs).length || !captcha) return;
    setBusy(true);
    try {
      const res = await formApi.sendOtp(e, code.trim(), captcha.captcha_token);
      onSent(e, res.pending_token);
    } catch (err) {
      setErrors(fieldErrors(err, t));
      // each picture can be tried only once
      newCaptcha();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card theme={theme}>
      <Field theme={theme} label={t('email')} required error={errors.email} hint={t('emailHint')}>
        <TextInput
          value={email}
          onChangeText={(v) => setEmail(v.trim())}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          maxLength={190}
          placeholder="name@example.com"
          placeholderTextColor={theme.muted}
          style={inputStyle(theme, !!errors.email)}
        />
      </Field>
      <Field theme={theme} label={t('captchaLabel')} required error={errors.captcha} hint={t('captchaHint')}>
        <View style={styles.captchaRow}>
          <View style={[styles.captchaImg, { borderColor: theme.line }]}>
            {captcha ? <CaptchaImage captcha={captcha} /> : <ActivityIndicator color={theme.primary} />}
          </View>
          <Pressable onPress={newCaptcha} hitSlop={8} style={[styles.iconBtn, { borderColor: theme.line }]} accessibilityRole="button" accessibilityLabel={t('newPicture')}>
            <RefreshIcon color={theme.primary} />
          </Pressable>
        </View>
        <TextInput
          value={code}
          onChangeText={(v) => setCode(v.replace(/[^A-Za-z0-9]/g, '').toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={8}
          style={[inputStyle(theme, !!errors.captcha), { marginTop: 10, letterSpacing: 6, fontFamily: FONTS.bodyBold }]}
          onSubmitEditing={send}
          returnKeyType="send"
        />
      </Field>
      <Button theme={theme} label={t('sendOtp')} onPress={send} busy={busy} disabled={!captcha} />
    </Card>
  );
}

function CaptchaImage({ captcha }: { captcha: Captcha }) {
  if (captcha.format === 'svg') {
    const xml = globalThis.atob(captcha.image.split(',')[1] ?? '');
    return <SvgXml xml={xml} width={190} height={60} />;
  }
  return <Image source={{ uri: captcha.image }} style={{ width: 190, height: 60 }} contentFit="contain" />;
}

/* ---------- step 1b: e-mail OTP ---------- */

function OtpStep(props: {
  email: string;
  pendingToken: string;
  resendSeconds: number;
  onPendingToken: (token: string) => void;
  onVerified: (verifiedToken: string) => void;
  onDuplicate: (s: Submitted) => void;
  onChangeEmail: () => void;
}) {
  const { theme, t } = useSettings();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [wait, setWait] = useState(props.resendSeconds);
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const verify = async (value = otp) => {
    if (!/^\d{6}$/.test(value)) {
      setError(t('invalidOtp'));
      return;
    }
    setBusy('verify');
    setError(null);
    try {
      const res = await formApi.verifyOtp(props.pendingToken, value);
      props.onVerified(res.verified_token);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'dup_email') {
        props.onDuplicate({
          reg_no: String(e.data.reg_no ?? ''),
          name: '',
          email: props.email,
          submitted_at: String(e.data.submitted_at ?? ''),
          submitted_on: String(e.data.submitted_at ?? ''),
          files: -1,
          ack_email: false,
        });
        return;
      }
      if (e instanceof ApiError && e.code === 'restart') {
        props.onChangeEmail();
        return;
      }
      setError(errorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  const resend = async () => {
    setBusy('resend');
    setError(null);
    setInfo(null);
    try {
      const res = await formApi.resendOtp(props.pendingToken);
      props.onPendingToken(res.pending_token);
      setInfo(res.message);
      setOtp('');
      setWait(res.resend_seconds || 60);
    } catch (e) {
      if (e instanceof ApiError && typeof e.data.wait_seconds === 'number') setWait(e.data.wait_seconds);
      setError(errorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card theme={theme}>
      <Text style={[styles.lead, { color: theme.ink }]}>
        {t('emailOtpSent')} <Text style={{ fontFamily: FONTS.bodyBold }}>{props.email}</Text>
      </Text>
      <Text style={[styles.small, { color: theme.muted, marginBottom: 12 }]}>{t('checkSpam')}</Text>
      {!!info && <Text style={[styles.small, { color: theme.ink, marginBottom: 8 }]}>{info}</Text>}
      <TextInput
        value={otp}
        onChangeText={(v) => {
          const c = v.replace(/\D/g, '').slice(0, 6);
          setOtp(c);
          setError(null);
          if (c.length === 6) verify(c);
        }}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        style={[inputStyle(theme, !!error), styles.otp]}
        accessibilityLabel={t('enterOtp')}
      />
      {!!error && <Text style={[styles.err, { color: theme.primary }]}>{error}</Text>}
      <Button theme={theme} label={t('verifyEmail')} onPress={() => verify()} busy={busy === 'verify'} disabled={!!busy} />
      <View style={styles.linkRow}>
        <Pressable onPress={resend} disabled={wait > 0 || !!busy} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.link, { color: wait > 0 ? theme.muted : theme.primary }]}>
            {wait > 0 ? `${t('resendIn')} ${wait} ${t('seconds')}` : t('resendOtp')}
          </Text>
        </Pressable>
        <Pressable onPress={props.onChangeEmail} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.link, { color: theme.primary }]}>{t('changeEmail')}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

/* ---------- step 2: the form ---------- */

function DetailsStep(props: {
  config: FormConfig;
  email: string;
  verifiedToken: string;
  onDone: (s: Submitted) => void;
  onRestart: () => void;
  onError: () => void;
}) {
  const { config } = props;
  const { theme, t } = useSettings();
  const { user, updateName } = useAuth();
  const own = splitPhone(user?.phone);

  const [name, setName] = useState(user?.name ?? '');
  const [country, setCountry] = useState(own.iso);
  const [mobile, setMobile] = useState(own.number);
  const [profession, setProfession] = useState('');
  const [professionOther, setProfessionOther] = useState('');
  const [classification, setClassification] = useState('');
  const [remarks, setRemarks] = useState('');
  const [declare, setDeclare] = useState(false);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [sheet, setSheet] = useState<'country' | 'profession' | 'classification' | null>(null);
  const [busy, setBusy] = useState(false);

  const countryObj = config.countries.find((c) => c.iso === country);
  const countryOptions = useMemo(() => config.countries.map((c) => ({ value: c.iso, label: c.name, hint: `+${c.code}` })), [config.countries]);
  const professionOptions = useMemo(
    () => [...config.professions.map((p) => ({ value: p, label: p })), { value: OTHER, label: t('otherProfession') }],
    [config.professions, t],
  );
  const classOptions = useMemo(() => config.classifications.map((c) => ({ value: c, label: c })), [config.classifications]);

  const clearError = (k: string) => setErrors((e) => (e[k] ? Object.fromEntries(Object.entries(e).filter(([key]) => key !== k)) : e));

  const pickFile = async () => {
    clearError('files');
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    const ext = (a.name.split('.').pop() ?? '').toLowerCase();
    if (!TYPES[ext]) {
      setErrors((e) => ({ ...e, files: t('fileWrongType') }));
      return;
    }
    if (a.size && a.size > config.max_file_bytes) {
      setErrors((e) => ({ ...e, files: `${t('fileTooBig')} ${humanBytes(config.max_file_bytes)}` }));
      return;
    }
    if (files.some((f) => f.name === a.name && f.size === (a.size ?? 0))) {
      setErrors((e) => ({ ...e, files: t('fileDuplicate') }));
      return;
    }
    setFiles((list) => [...list, { uri: a.uri, name: a.name, size: a.size ?? 0, mimeType: TYPES[ext], webFile: a.file }].slice(0, config.max_files));
  };

  const validate = (): Errors => {
    const e: Errors = {};
    const n = name.trim();
    if (n.length < 2 || n.length > 100) e.name = t('enterName');
    if (!checkMobile(countryObj, mobile)) e.mobile = country === 'IN' ? t('invalidMobile') : t('mobileLength');
    if (!profession) e.profession = t('chooseProfession');
    if (profession === OTHER && professionOther.trim().length < 2) e.profession_other = t('writeProfession');
    if (!classification) e.classification = t('chooseClassification');
    if (config.attachment_required && files.length === 0) e.files = t('attachRequired');
    if (!declare) e.declare = t('confirmDeclaration');
    return e;
  };

  const submit = async () => {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      props.onError();
      return;
    }
    setBusy(true);
    try {
      const res = await formApi.submit(
        {
          verified_token: props.verifiedToken,
          name: name.trim(),
          country,
          mobile: mobile.trim(),
          profession,
          profession_other: profession === OTHER ? professionOther.trim() : '',
          classification,
          remarks: remarks.trim(),
          declare: '1',
        },
        files,
      );
      // the name typed here becomes the profile's too; the form itself is already sent, so a failure is not shown
      if (user && name.trim() !== user.name) updateName(name.trim()).catch(() => {});
      props.onDone(res);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'restart') {
        props.onRestart();
        return;
      }
      if (err instanceof ApiError && err.code === 'dup_email') {
        props.onDone({ reg_no: String(err.data.reg_no ?? ''), name: name.trim(), email: props.email, submitted_at: '', submitted_on: '', files: -1, ack_email: false });
        return;
      }
      const fe = fieldErrors(err, t);
      // the server names attachments file_1, file_2 …: show them under the attachment list
      const fileMsgs = Object.entries(fe).filter(([k]) => k.startsWith('file_'));
      const rest: Errors = Object.fromEntries(Object.entries(fe).filter(([k]) => !k.startsWith('file_')));
      if (fileMsgs.length) {
        rest.files = fileMsgs.map(([k, v]) => `${files[Number(k.slice(5)) - 1]?.name ?? k}: ${v}`).join('\n');
      }
      setErrors(rest);
      props.onError();
    } finally {
      setBusy(false);
    }
  };

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <Card theme={theme}>
      {hasErrors && (
        <Text style={[styles.alert, { color: theme.primary, borderColor: theme.primary }]}>{errors._form || errors.captcha || t('fixErrors')}</Text>
      )}

      <Field theme={theme} label={t('fullName')} required error={errors.name} hint={t('fullNameHint')}>
        <TextInput
          value={name}
          onChangeText={(v) => {
            setName(v);
            clearError('name');
          }}
          maxLength={100}
          autoComplete="name"
          style={inputStyle(theme, !!errors.name)}
        />
      </Field>

      <Field theme={theme} label={t('email')} required>
        <View style={[styles.verified, { borderColor: theme.line, backgroundColor: theme.bg }]}>
          <Text style={[styles.inputText, { color: theme.ink, flex: 1 }]} numberOfLines={1}>
            {props.email}
          </Text>
          <Text style={[styles.badge, { color: '#1E7B4A' }]}>✔ {t('emailVerified')}</Text>
        </View>
      </Field>

      <Field theme={theme} label={t('mobileWithCode')} required error={errors.mobile} hint={t('mobileFormHint')}>
        <View style={styles.mobileRow}>
          <Pressable onPress={() => setSheet('country')} style={[styles.select, styles.codeBtn, { borderColor: theme.line, backgroundColor: theme.bg }]} accessibilityRole="button" accessibilityLabel={t('country')}>
            <Text style={[styles.inputText, { color: theme.ink }]} numberOfLines={1}>
              {country} +{countryObj?.code}
            </Text>
            <ChevronDown color={theme.muted} />
          </Pressable>
          <TextInput
            value={mobile}
            onChangeText={(v) => {
              setMobile(v.replace(/[^\d\s+\-()]/g, '').slice(0, 16));
              clearError('mobile');
            }}
            keyboardType="phone-pad"
            autoComplete="tel-national"
            maxLength={16}
            style={[inputStyle(theme, !!errors.mobile), { flex: 1, minWidth: 0 }]}
          />
        </View>
      </Field>

      <Field theme={theme} label={t('profession')} required error={errors.profession}>
        <SelectButton theme={theme} value={profession === OTHER ? t('otherProfession') : profession} placeholder={t('select')} error={!!errors.profession} onPress={() => setSheet('profession')} />
      </Field>
      {profession === OTHER && (
        <Field theme={theme} label={t('writeProfession')} required error={errors.profession_other}>
          <TextInput
            value={professionOther}
            onChangeText={(v) => {
              setProfessionOther(v);
              clearError('profession_other');
            }}
            maxLength={100}
            style={inputStyle(theme, !!errors.profession_other)}
          />
        </Field>
      )}

      <Field
        theme={theme}
        label={t('attachments')}
        required={config.attachment_required}
        error={errors.files}
        hint={`${t('attachHint')} ${humanBytes(config.max_file_bytes)}${config.max_files > 1 ? `, ${config.max_files} ${t('attachUpTo')}` : ''}. ${t('noPasswordPdf')}`}
      >
        {files.map((f, i) => (
          <View key={`${f.uri}-${i}`} style={[styles.fileRow, { borderColor: theme.line, backgroundColor: theme.bg }]}>
            <Text style={[styles.fileType, { backgroundColor: theme.primary, color: theme.onPrimary }]}>{(f.name.split('.').pop() ?? '').toUpperCase()}</Text>
            <Text style={[styles.inputText, { color: theme.ink, flex: 1 }]} numberOfLines={1}>
              {f.name}
            </Text>
            <Text style={[styles.small, { color: theme.muted }]}>{humanBytes(f.size)}</Text>
            <Pressable
              onPress={() => {
                setFiles((list) => list.filter((_, j) => j !== i));
                clearError('files');
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('remove')}
            >
              <CloseIcon size={18} color={theme.muted} />
            </Pressable>
          </View>
        ))}
        {files.length < config.max_files && (
          <Pressable onPress={pickFile} style={[styles.addFile, { borderColor: theme.primary }]} accessibilityRole="button">
            <AttachIcon color={theme.primary} />
            <Text style={[styles.link, { color: theme.primary }]}>{t('addFile')}</Text>
          </Pressable>
        )}
      </Field>

      <Field theme={theme} label={t('remarks')} error={errors.remarks} hint={`${t('remarksHint')} · ${remarks.length} / ${config.remarks_max}`}>
        <TextInput
          value={remarks}
          onChangeText={(v) => {
            setRemarks(v.slice(0, config.remarks_max));
            clearError('remarks');
          }}
          multiline
          maxLength={config.remarks_max}
          textAlignVertical="top"
          style={[inputStyle(theme, !!errors.remarks), { height: 120, paddingTop: 10 }]}
        />
      </Field>

      <Field theme={theme} label={t('classification')} required error={errors.classification}>
        <SelectButton theme={theme} value={classification} placeholder={t('select')} error={!!errors.classification} onPress={() => setSheet('classification')} />
      </Field>

      <Pressable
        onPress={() => {
          setDeclare((v) => !v);
          clearError('declare');
        }}
        style={styles.declare}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: declare }}
      >
        <View style={[styles.checkbox, { borderColor: errors.declare ? theme.primary : theme.muted, backgroundColor: declare ? theme.primary : 'transparent' }]}>
          {declare && <CheckIcon size={15} color={theme.onPrimary} />}
        </View>
        <Text style={[styles.declareText, { color: theme.ink }]}>{t('declaration')}</Text>
      </Pressable>
      {!!errors.declare && <Text style={[styles.err, { color: theme.primary }]}>{errors.declare}</Text>}

      <Button theme={theme} label={busy ? t('submitting') : t('submit')} onPress={submit} busy={busy} />

      <SelectSheet
        visible={sheet === 'country'}
        title={t('country')}
        options={countryOptions}
        selected={country}
        searchPlaceholder={t('searchCountry')}
        onSelect={(v) => {
          setCountry(v);
          clearError('mobile');
        }}
        onClose={() => setSheet(null)}
      />
      <SelectSheet
        visible={sheet === 'profession'}
        title={t('profession')}
        options={professionOptions}
        selected={profession}
        onSelect={(v) => {
          setProfession(v);
          clearError('profession');
        }}
        onClose={() => setSheet(null)}
      />
      <SelectSheet
        visible={sheet === 'classification'}
        title={t('classification')}
        options={classOptions}
        selected={classification}
        onSelect={(v) => {
          setClassification(v);
          clearError('classification');
        }}
        onClose={() => setSheet(null)}
      />
    </Card>
  );
}

/* ---------- step 3: registration ID ---------- */

function DoneStep({ result, onNew }: { result: Submitted; onNew: () => void }) {
  const { theme, t } = useSettings();
  const fresh = result.files >= 0; // -1 = found an earlier submission for this e-mail

  return (
    <Card theme={theme}>
      <View style={{ alignItems: 'center' }}>
        <View style={[styles.tick, { backgroundColor: fresh ? '#1E7B4A' : theme.accent }]}>
          <CheckIcon size={30} color="#fff" />
        </View>
        <Text style={[styles.h2, { color: theme.ink, textAlign: 'center' }]}>{fresh ? t('submittedTitle') : t('alreadySubmitted')}</Text>
        <Text style={[styles.small, { color: theme.muted, textAlign: 'center' }]}>{t('keepRegId')}</Text>
        <View style={[styles.regBox, { borderColor: theme.primary }]}>
          <Text style={[styles.small, { color: theme.muted }]}>{t('stepDone')}</Text>
          <Text selectable style={[styles.regNo, { color: theme.primary }]}>
            {result.reg_no}
          </Text>
        </View>
      </View>
      {!!result.name && <Row theme={theme} label={t('fullName')} value={result.name} />}
      <Row theme={theme} label={t('email')} value={result.email} />
      {fresh && <Row theme={theme} label={t('files')} value={String(result.files)} />}
      {!!result.submitted_on && <Row theme={theme} label={t('submittedOn')} value={result.submitted_on} />}
      {fresh && result.ack_email && (
        <Text style={[styles.small, { color: theme.muted, marginTop: 10 }]}>
          {t('ackSent')} {result.email}
        </Text>
      )}
      <Button
        theme={theme}
        label={t('share')}
        onPress={() => Share.share({ message: `Gagananchal – ICCR\n${t('stepDone')}: ${result.reg_no}\n${result.email}` }).catch(() => {})}
      />
      <Pressable onPress={onNew} style={{ alignSelf: 'center', marginTop: 16 }} hitSlop={8} accessibilityRole="button">
        <Text style={[styles.link, { color: theme.primary }]}>{t('startAgain')}</Text>
      </Pressable>
    </Card>
  );
}
