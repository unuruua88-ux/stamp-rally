import type { Gender } from '@/lib/types';
import { Switch } from './ui';

/** マイページのプロフィール入力欄 */
export interface ProfileForm {
  last_name: string;
  first_name: string;
  last_name_kana: string;
  first_name_kana: string;
  phone: string;
  postal_code: string;
  address: string;
  birth_year: string;
  gender: Gender | '';
  receive_newsletter: boolean;
}

export const emptyProfileForm: ProfileForm = {
  last_name: '', first_name: '', last_name_kana: '', first_name_kana: '',
  phone: '', postal_code: '', address: '', birth_year: '', gender: '', receive_newsletter: false,
};

const thisYear = new Date().getFullYear();
const years = Array.from({ length: 100 }, (_, i) => thisYear - 5 - i);

export function ProfileFields({ value, onChange }: { value: ProfileForm; onChange: (v: ProfileForm) => void }) {
  const set = <K extends keyof ProfileForm>(k: K, v: ProfileForm[K]) => onChange({ ...value, [k]: v });

  return (
    <div className="form-grid">
      <div className="field">
        <span>お名前<em className="req">*</em></span>
        <div className="field-row">
          <input className="input" placeholder="姓" required autoComplete="family-name"
            value={value.last_name} onChange={(e) => set('last_name', e.target.value)} />
          <input className="input" placeholder="名" required autoComplete="given-name"
            value={value.first_name} onChange={(e) => set('first_name', e.target.value)} />
        </div>
      </div>
      <div className="field">
        <span>フリガナ</span>
        <div className="field-row">
          <input className="input" placeholder="セイ" pattern="[ァ-ヶー　 ]+" title="全角カタカナで入力してください"
            value={value.last_name_kana} onChange={(e) => set('last_name_kana', e.target.value)} />
          <input className="input" placeholder="メイ" pattern="[ァ-ヶー　 ]+" title="全角カタカナで入力してください"
            value={value.first_name_kana} onChange={(e) => set('first_name_kana', e.target.value)} />
        </div>
      </div>
      <label className="field">
        <span>電話番号<em className="req">*</em></span>
        <input className="input" type="tel" inputMode="tel" placeholder="090-1234-5678" required autoComplete="tel"
          pattern="[0-9\-]{10,13}" title="数字とハイフンで入力してください"
          value={value.phone} onChange={(e) => set('phone', e.target.value)} />
      </label>
      <label className="field">
        <span>郵便番号<em className="req">*</em></span>
        <input className="input" inputMode="numeric" placeholder="123-4567" required autoComplete="postal-code"
          pattern="\d{3}-?\d{4}" title="例：123-4567"
          value={value.postal_code} onChange={(e) => set('postal_code', e.target.value)} />
      </label>
      <label className="field full">
        <span>住所<em className="req">*</em></span>
        <input className="input" placeholder="例：東京都台東区浅草1-1-1 ○○マンション101" required autoComplete="street-address"
          value={value.address} onChange={(e) => set('address', e.target.value)} />
      </label>
      <label className="field">
        <span>生まれ年</span>
        <select className="input" value={value.birth_year} onChange={(e) => set('birth_year', e.target.value)}>
          <option value="">選択しない</option>
          {years.map((y) => <option key={y} value={y}>{y}年</option>)}
        </select>
      </label>
      <label className="field">
        <span>性別</span>
        <select className="input" value={value.gender} onChange={(e) => set('gender', e.target.value as Gender | '')}>
          <option value="">選択しない</option>
          <option value="female">女性</option>
          <option value="male">男性</option>
          <option value="other">その他</option>
          <option value="no_answer">回答しない</option>
        </select>
      </label>
      <div className="full">
        <Switch checked={value.receive_newsletter} onChange={(v) => set('receive_newsletter', v)}
          label="お得な情報をメールで受け取る" hint="イベントやキャンペーンのお知らせをお送りします" />
      </div>
    </div>
  );
}
