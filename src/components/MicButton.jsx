import { useEffect, useRef, useState } from 'react';
import { appendDictation, dictationSupported, startDictation } from '../lib/dictation.js';
import { Icons } from './ui.jsx';

// Mic button for a text field. Tap, speak, and the words are added to the field.
// Pass setValue (a state setter) to append, or onText to handle the words yourself.
export function MicButton({ setValue, onText, maxLength, label = 'Speak instead of typing', className = '' }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(null);
  const rec = useRef(null);

  useEffect(() => () => rec.current?.abort(), []);
  if (!dictationSupported) return null;

  const toggle = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    setError(null);
    setListening(true);
    rec.current = startDictation({
      onText: (text) => (onText ? onText(text) : setValue((v) => appendDictation(v, text, maxLength))),
      onEnd: (message) => {
        setListening(false);
        setError(message);
      },
    });
  };

  return (
    <>
      <button
        type="button"
        className={`mic${listening ? ' is-listening' : ''} ${className}`}
        aria-pressed={listening}
        aria-label={listening ? 'Stop listening' : label}
        title={error || (listening ? 'Listening… tap to stop' : label)}
        onClick={toggle}
      >
        <Icons.mic />
      </button>
      {error && <span role="alert" className="sr-only">{error}</span>}
    </>
  );
}

// Puts a mic button inside the right edge of an input or textarea.
export function Dictate({ setValue, maxLength, children }) {
  return (
    <div className="dictate-wrap">
      {children}
      <MicButton setValue={setValue} maxLength={maxLength} className="mic-inset" />
    </div>
  );
}
