import { useEffect, useRef, useState } from 'react';
import { appendDictation, dictationSupported, startDictation } from '../lib/dictation.js';
import { Icons } from './ui.jsx';

// Mic button for a text field. Tap, speak, and the words are added to the field.
// Pass setValue (a state setter) to append, or onText to handle the words yourself.
// While listening, a status pill at the bottom of the screen shows what it hears, or why it stopped.
export function MicButton({ setValue, onText, maxLength, label = 'Speak instead of typing', className = '' }) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [error, setError] = useState(null);
  const rec = useRef(null);

  useEffect(() => () => {
    if (rec.current) rec.current.stoppedByUser = true;
    rec.current?.abort();
  }, []);
  // Errors stay up long enough to read, then clear.
  useEffect(() => {
    if (!error) return undefined;
    const t = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(t);
  }, [error]);
  if (!dictationSupported) return null;

  const toggle = () => {
    if (listening) {
      // Stopping keeps whatever was heard; if nothing was, the status says why.
      rec.current?.stop();
      return;
    }
    setError(null);
    setHeard('');
    setListening(true);
    rec.current = startDictation({
      onHeard: setHeard,
      onText: (text) => (onText ? onText(text) : setValue((v) => appendDictation(v, text, maxLength))),
      onEnd: (message) => {
        setListening(false);
        setHeard('');
        setError(message);
      },
    });
  };

  const status = listening ? heard || 'Listening… start speaking' : error;

  return (
    <>
      <button
        type="button"
        className={`mic${listening ? ' is-listening' : ''} ${className}`}
        aria-pressed={listening}
        aria-label={listening ? 'Stop listening' : label}
        title={listening ? 'Listening… tap to stop' : label}
        onClick={toggle}
      >
        <Icons.mic />
      </button>
      {status && (
        <span role={error && !listening ? 'alert' : 'status'} className={`mic-status${error && !listening ? ' is-error' : ''}`}>
          {listening && <span className="mic-dot" aria-hidden="true" />}
          {status}
        </span>
      )}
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
