(() => {
  'use strict';
  const current=document.querySelector('meta[name="ewr-build"]').content;
  const button=document.getElementById('updateGame');
  const status=document.getElementById('updateStatus');
  document.getElementById('buildLabel').textContent='BUILD '+current.slice(0,8).toUpperCase();
  button.addEventListener('click', async () => {
    button.disabled=true;
    status.textContent='Checking the server for a newer version…';
    try {
      const url=new URL('version.json',location.href);
      url.searchParams.set('check',Date.now().toString());
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok)throw new Error('Version information unavailable');
      const next=await response.json();
      if(typeof next.build!=='string'||!/^[a-f0-9]{16}$/.test(next.build))throw new Error('Invalid version');
      if(next.build===current){status.textContent='You are running the latest version.';return;}
      if(!confirm('A new simulator version is ready. Reloading will restart your current traffic session. Update now?')){status.textContent='Update available. Check again when you are ready.';return;}
      const page=new URL(location.href);
      page.searchParams.set('build',next.build);
      page.searchParams.set('refresh',Date.now().toString());
      status.textContent='Opening the new version…';
      location.replace(page.href);
    } catch(error) {
      status.textContent='Unable to check for updates. Check your internet connection and try again.';
    } finally {button.disabled=false;}
  });
})();

