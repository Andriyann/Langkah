import { Avatar, AvatarEditor } from './profile-avatar';
import { avatarColors, cleanName, applyProfileTheme } from './profile';
import { IconBadge } from './icons';
import { AnimatedNumber, Card, Field } from './ui';

export function ProfileNames({ prefs, save, intro = false }) {
  return <form className="profile-fields" onSubmit={event=>{
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save({displayName:cleanName(form.get('displayName')),nickname:cleanName(form.get('nickname'),20)});
  }}>
    <Field label="Nama tampilan" name="displayName" maxLength={40} defaultValue={prefs.displayName}/>
    {!intro && <Field label="Nama sapaan (opsional)" name="nickname" maxLength={20} defaultValue={prefs.nickname}/>}
    <button type="submit" className="button primary">{intro?'Lanjut':'Simpan nama'}</button>
  </form>;
}
export function ProfileIdentity({ prefs, setPrefs, avatar, profileAccount, avatarInvalid, openAvatar, updateAvatar, notify, counts, streak }) {
  const name = prefs.displayName || 'Profil Langkah';
  return <>
    <Card className="profile-identity">
      <Avatar avatar={avatar} name={name} size={88} decorative={false}/>
      <div><h2>{name}</h2><p className="muted">{profileAccount.email || 'Profil perangkat'}</p>
        {profileAccount.email && <span className="tag">{profileAccount.owner?'Pemilik':'Akun disetujui'}</span>}
        <p><AnimatedNumber value={streak} format={String}/> hari berturut-turut · <AnimatedNumber value={Object.values(counts).filter(Boolean).length} format={String}/> hari aktif</p>
      </div>
      <div className="record-actions">
        <button className="button quiet" onClick={openAvatar}>Ganti foto atau avatar</button>
        {avatar?.dataUrl && <button className="button quiet" onClick={()=>{
          const old = avatar;
          if(updateAvatar({kind:'initials',color:avatarColors[0]})) notify('Avatar diganti ke inisial.',()=>updateAvatar(old));
        }}>Hapus avatar</button>}
      </div>
      {avatarInvalid && <p role="status">Avatar tersimpan tidak dapat dibuka. Inisial tetap tersedia.</p>}
      <small>Foto, avatar dan preferensi Profil tersimpan di perangkat ini, di luar cadangan keuangan.</small>
    </Card>
    <Card><h2 className="themed-heading"><IconBadge name="Contact" tone="income" size={16}/>Nama dan sapaan</h2>
      <ProfileNames key={prefs.displayName+'|'+prefs.nickname} prefs={prefs} save={values=>{setPrefs(values);notify('Nama disimpan.');}}/>
    </Card>
  </>;
}
export { AvatarEditor };

const themeNames = {tunas:'Tunas',samudra:'Samudra',senja:'Senja',anggur:'Anggur',grafit:'Grafit'};
export function ProfileTheme({prefs,setPrefs,state,setSection,notify}) {
  const currentMode = prefs.appearance || (state.dark?'dark':'light');
  function pickTheme(theme) {
    if (theme===prefs.theme) return;
    const previous=prefs.theme;
    const apply=()=>{
      setPrefs({theme});
      applyProfileTheme({...prefs,theme},state.dark);
    };
    if (!prefs.quiet && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.startViewTransition) {
      document.startViewTransition(apply);
    } else apply();
    notify(`Tema ${themeNames[theme]} diterapkan.`,()=>{
      setPrefs({theme:previous});
      applyProfileTheme({...prefs,theme:previous},state.dark);
    });
  }
  return <Card><h2 className="themed-heading"><IconBadge name="Palette" tone="info" size={16}/>Tema dan mode</h2>
    <div className="profile-theme-grid" role="group" aria-label="Tema warna">
      {Object.entries(themeNames).map(([key,label])=><button type="button" className="profile-theme-preview"
        data-theme={key} key={key} aria-pressed={prefs.theme===key} onClick={()=>pickTheme(key)}>
        <span>{label}</span><i aria-hidden="true">{prefs.theme===key?'✓':'↗'}</i>
      </button>)}
    </div>
    <div className="transaction-choices" role="group" aria-label="Mode tampilan">
      {[['light','Terang'],['dark','Gelap'],['system','Ikuti sistem']].map(([mode,label])=><button key={mode}
        className="transaction-chip" type="button" aria-pressed={currentMode===mode} onClick={()=>{
          if (mode!=='system' && state.dark!==(mode==='dark') && !setSection('dark',mode==='dark')) return;
          setPrefs({appearance:mode});
        }}>{label}</button>)}
    </div>
  </Card>;
}
