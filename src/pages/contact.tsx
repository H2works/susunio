import {useState, type ChangeEvent, type FormEvent, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import rawSiteData from '@site/.kuroco/site-data.json';
import type {KurocoInquiryField, KurocoSiteData} from '@site/src/types/kuroco';
import styles from './contact.module.css';

const siteData = rawSiteData as unknown as KurocoSiteData;

interface InquiryError {
  message?: string;
  field?: string;
}

interface UploadedFileValue {
  file_id: string;
  file_nm: string;
}

type FieldValue = string | string[] | boolean | UploadedFileValue | null;

function buildInitialValues(fields: KurocoInquiryField[]): Record<string, FieldValue> {
  const init: Record<string, FieldValue> = {};
  for (const field of fields) {
    if (field.type === 5) {
      init[field.submitKey] = field.options
        .filter((o) => o.isDefault)
        .map((o) => o.key);
    } else if (field.type === 13) {
      init[field.submitKey] = false;
    } else if (field.type === 7) {
      init[field.submitKey] = null;
    } else if (field.type === 3 || field.type === 4) {
      const def = field.options.find((o) => o.isDefault);
      init[field.submitKey] = def ? def.key : '';
    } else {
      init[field.submitKey] = '';
    }
  }
  return init;
}

export default function ContactPage(): ReactNode {
  const {i18n} = useDocusaurusContext();
  const locale = i18n.currentLocale || siteData.defaultLocale;
  const kurocoLang = siteData.kurocoLangByLocale?.[locale] || locale;
  const isEn = locale !== 'ja';
  const localeData =
    siteData.localesData[locale] || siteData.localesData[siteData.defaultLocale];
  const fallbackData = siteData.localesData[siteData.defaultLocale];
  const contactForm = localeData?.contactForm || fallbackData?.contactForm || null;
  const fields = contactForm?.fields || [];
  const helpHomeRoute = siteData.helpHomeRoute || '/';

  const [values, setValues] = useState<Record<string, FieldValue>>(() =>
    buildInitialValues(fields),
  );
  const [uploadingKeys, setUploadingKeys] = useState<Record<string, boolean>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isAnyUploading = Object.values(uploadingKeys).some(Boolean);

  const setFieldValue = (key: string, val: FieldValue) => {
    setValues((prev) => ({...prev, [key]: val}));
  };

  const toggleCheckbox = (key: string, optionKey: string) => {
    setValues((prev) => {
      const current = Array.isArray(prev[key]) ? (prev[key] as string[]) : [];
      const exists = current.includes(optionKey);
      return {
        ...prev,
        [key]: exists
          ? current.filter((v) => v !== optionKey)
          : [...current, optionKey],
      };
    });
  };

  const handleFileChange = async (
    field: KurocoInquiryField,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) {
      setFieldValue(field.submitKey, null);
      return;
    }

    setUploadingKeys((prev) => ({...prev, [field.submitKey]: true}));
    setUploadErrors((prev) => ({...prev, [field.submitKey]: ''}));

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(
        `${siteData.apiBase}/rcms-api/${siteData.apiId}/upload`,
        {
          method: 'POST',
          headers: {'X-Requested-With': 'XMLHttpRequest'},
          body: formData,
        },
      );

      if (res.status === 429) {
        setUploadErrors((prev) => ({
          ...prev,
          [field.submitKey]: isEn
            ? 'Too many uploads. Please wait a moment and try again.'
            : 'アップロード回数の上限に達しました。少し時間をおいてお試しください。',
        }));
        setFieldValue(field.submitKey, null);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        file_id?: string;
        errors?: Array<string | InquiryError>;
      };

      if (!res.ok || !data.file_id || (Array.isArray(data.errors) && data.errors.length > 0)) {
        const firstErr = data.errors?.[0];
        const detail =
          typeof firstErr === 'string' ? firstErr : firstErr?.message || '';
        setUploadErrors((prev) => ({
          ...prev,
          [field.submitKey]:
            detail ||
            (isEn
              ? 'Failed to upload file. Please check file type/size.'
              : 'ファイルのアップロードに失敗しました。形式やサイズをご確認ください。'),
        }));
        setFieldValue(field.submitKey, null);
        return;
      }

      setFieldValue(field.submitKey, {
        file_id: data.file_id,
        file_nm: file.name,
      });
    } catch {
      setUploadErrors((prev) => ({
        ...prev,
        [field.submitKey]: isEn
          ? 'Network error while uploading file.'
          : 'ファイルアップロード中に通信エラーが発生しました。',
      }));
      setFieldValue(field.submitKey, null);
    } finally {
      setUploadingKeys((prev) => ({...prev, [field.submitKey]: false}));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || isAnyUploading) return;

    // Validate required file fields
    for (const field of fields) {
      if (field.type === 7 && field.required === 2) {
        const val = values[field.submitKey] as UploadedFileValue | null;
        if (!val?.file_id) {
          setErrorMsg(
            isEn
              ? `Please upload a file for "${field.title}".`
              : `「${field.title}」のファイルを添付してください。`,
          );
          return;
        }
      }
    }

    setSubmitting(true);
    setErrorMsg('');

    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const v = values[field.submitKey];
      if (field.type === 7) {
        if (v && typeof v === 'object' && 'file_id' in v && v.file_id) {
          payload[field.submitKey] = {
            file_id: v.file_id,
            file_nm: v.file_nm,
          };
        }
        continue;
      }
      if (typeof v === 'string') {
        payload[field.submitKey] = v.trim();
      } else {
        payload[field.submitKey] = v;
      }
    }

    try {
      const res = await fetch(
        `${siteData.apiBase}/rcms-api/${siteData.apiId}/inquiry/contact?_lang=${encodeURIComponent(kurocoLang)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify(payload),
        },
      );

      if (res.status === 429) {
        setErrorMsg(
          isEn
            ? 'Too many submissions. Please wait a moment and try again.'
            : '送信回数の上限に達しました。少し時間をおいてからお試しください。',
        );
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        errors?: Array<string | InquiryError>;
      };

      if (!res.ok || (Array.isArray(data.errors) && data.errors.length > 0)) {
        const firstErr = data.errors?.[0];
        const detail =
          typeof firstErr === 'string' ? firstErr : firstErr?.message || '';
        setErrorMsg(
          detail ||
            (isEn
              ? 'Please check your input and try again.'
              : '入力内容をご確認のうえ、もう一度お試しください。'),
        );
        return;
      }

      setSubmitted(true);
      setValues(buildInitialValues(fields));
      setUploadErrors({});
    } catch {
      setErrorMsg(
        isEn
          ? 'Failed to send your inquiry. Please try again later.'
          : '送信中にエラーが発生しました。時間をおいて再度お試しください。',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (field: KurocoInquiryField): ReactNode => {
    const id = `contact-${field.submitKey}`;
    const isRequired = field.required === 2;
    const rawVal = values[field.submitKey];

    switch (field.type) {
      case 2:
        return (
          <textarea
            id={id}
            required={isRequired}
            rows={6}
            value={typeof rawVal === 'string' ? rawVal : ''}
            onChange={(e) => setFieldValue(field.submitKey, e.target.value)}
            placeholder={field.placeholder}
            className={styles.textarea}
          />
        );

      case 3:
        return (
          <div className={styles.choiceGroup}>
            {field.options.map((opt) => (
              <label key={opt.key} className={styles.choiceLabel}>
                <input
                  type="radio"
                  name={id}
                  value={opt.key}
                  required={isRequired}
                  checked={rawVal === opt.key}
                  onChange={() => setFieldValue(field.submitKey, opt.key)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        );

      case 4:
        return (
          <select
            id={id}
            required={isRequired}
            value={typeof rawVal === 'string' ? rawVal : ''}
            onChange={(e) => setFieldValue(field.submitKey, e.target.value)}
            className={styles.input}>
            <option value="">
              {isEn ? 'Please select...' : '選択してください'}
            </option>
            {field.options.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>
        );

      case 5: {
        const selected = Array.isArray(rawVal) ? rawVal : [];
        return (
          <div className={styles.choiceGroup}>
            {field.options.map((opt) => (
              <label key={opt.key} className={styles.choiceLabel}>
                <input
                  type="checkbox"
                  checked={selected.includes(opt.key)}
                  onChange={() => toggleCheckbox(field.submitKey, opt.key)}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        );
      }

      case 6:
        return (
          <input
            id={id}
            type="date"
            required={isRequired}
            value={typeof rawVal === 'string' ? rawVal : ''}
            onChange={(e) => setFieldValue(field.submitKey, e.target.value)}
            className={styles.input}
          />
        );

      case 7: {
        const uploaded =
          rawVal && typeof rawVal === 'object' && 'file_id' in rawVal
            ? (rawVal as UploadedFileValue)
            : null;
        const isUploading = Boolean(uploadingKeys[field.submitKey]);
        const upErr = uploadErrors[field.submitKey];
        const accept =
          field.options.length > 0
            ? field.options
                .map((o) => o.key.trim())
                .filter(Boolean)
                .map((ext) => (ext.startsWith('.') ? ext : `.${ext}`))
                .join(',')
            : undefined;

        return (
          <div className={styles.fileBox}>
            <input
              id={id}
              type="file"
              accept={accept}
              disabled={isUploading}
              onChange={(e) => void handleFileChange(field, e)}
              className={styles.fileInput}
            />
            {isUploading && (
              <p className={styles.helpMsg}>
                {isEn ? 'Uploading file...' : 'ファイルをアップロード中です...'}
              </p>
            )}
            {uploaded && !isUploading && (
              <div className={styles.uploadedFile}>
                <span>{uploaded.file_nm}</span>
                <button
                  type="button"
                  className={styles.clearFileBtn}
                  onClick={() => setFieldValue(field.submitKey, null)}>
                  {isEn ? 'Remove' : '削除'}
                </button>
              </div>
            )}
            {upErr && <p className={styles.uploadError}>{upErr}</p>}
          </div>
        );
      }

      case 13:
        return (
          <label className={styles.choiceLabel}>
            <input
              id={id}
              type="checkbox"
              required={isRequired}
              checked={Boolean(rawVal)}
              onChange={(e) => setFieldValue(field.submitKey, e.target.checked)}
            />
            <span>{field.title}</span>
          </label>
        );

      default:
        return (
          <input
            id={id}
            type={field.isEmail ? 'email' : 'text'}
            required={isRequired}
            value={typeof rawVal === 'string' ? rawVal : ''}
            onChange={(e) => setFieldValue(field.submitKey, e.target.value)}
            placeholder={field.placeholder}
            className={styles.input}
          />
        );
    }
  };

  const pageTitle = contactForm?.title || (isEn ? 'Contact' : 'お問い合わせ');
  const pageDesc =
    contactForm?.description ||
    (isEn
      ? 'Send us a message using the form below.'
      : '下記フォームよりお気軽にお問い合わせください。');

  return (
    <Layout title={pageTitle} description={pageDesc}>
      <main className={styles.main}>
        <Heading as="h1" className={styles.heading}>
          {pageTitle}
        </Heading>
        {pageDesc && <p className={styles.lead}>{pageDesc}</p>}

        {submitted ? (
          <div className={styles.successBox} role="status">
            <Heading as="h2" className={styles.successTitle}>
              {isEn ? 'Thank you for your inquiry!' : 'お問い合わせを受け付けました'}
            </Heading>
            <p className={styles.successText}>
              {contactForm?.thanksText ||
                (isEn
                  ? 'We have received your message and will get back to you shortly.'
                  : 'ご連絡ありがとうございます。内容を確認のうえ、担当者より折り返しご連絡いたします。')}
            </p>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => setSubmitted(false)}>
                {isEn ? 'Send another message' : '続けて送信する'}
              </button>
              <Link to={helpHomeRoute} className={styles.primaryLink}>
                {isEn ? 'Back to Help Center' : 'ヘルプセンターへ戻る'}
              </Link>
            </div>
          </div>
        ) : fields.length === 0 ? (
          <p className={styles.lead}>
            {isEn
              ? 'Contact form is currently unavailable.'
              : '現在お問い合わせフォームは利用できません。'}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className={styles.form}>
            {errorMsg && (
              <div className={styles.errorBox} role="alert">
                {errorMsg}
              </div>
            )}

            {fields.map((field) => (
              <div key={field.key} className={styles.field}>
                {field.type !== 13 && (
                  <label htmlFor={`contact-${field.submitKey}`} className={styles.label}>
                    {field.title}
                    {field.required === 2 && (
                      <span className={styles.required}>*</span>
                    )}
                  </label>
                )}
                {renderField(field)}
                {field.msg && <p className={styles.helpMsg}>{field.msg}</p>}
              </div>
            ))}

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={submitting || isAnyUploading}>
              {submitting
                ? isEn
                  ? 'Sending...'
                  : '送信中...'
                : isAnyUploading
                  ? isEn
                    ? 'Uploading...'
                    : 'アップロード中...'
                  : isEn
                    ? 'Send Message'
                    : '送信する'}
            </button>
          </form>
        )}
      </main>
    </Layout>
  );
}
