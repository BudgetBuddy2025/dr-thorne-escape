'use client'
import { useState, useEffect } from 'react'
import { getTranslation, detectLanguage } from './i18n'

export function useLanguage() {
  const [lang, setLang] = useState('en')

  useEffect(() => {
    if (typeof navigator !== 'undefined') {
      const detected = detectLanguage(navigator.language)
      setLang(detected)
    }
  }, [])

  const t = (key: string): string => getTranslation(key, lang)
  const isRTL = lang === 'ar'

  return { lang, t, isRTL }
}
