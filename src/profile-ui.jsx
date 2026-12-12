import { Avatar, AvatarEditor } from './profile-avatar';
import { avatarColors, cleanName } from './profile';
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
