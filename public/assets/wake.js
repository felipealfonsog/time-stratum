// Screen Wake Lock controller. Browser/OS may revoke or deny the request.
export function createWakeController({request, desired, visible, onState}) {
  let sentinel=null, pending=null;
  const supported=typeof request==='function';
  async function sync(){
    if(!supported){onState(desired()?'unsupported':'off');return;}
    if(!desired()||!visible()){
      if(sentinel){
        const old=sentinel;sentinel=null;
        try{await old.release();}catch{}
      }
      onState(desired()?'released':'off');return;
    }
    if(sentinel&&!sentinel.released){onState('active');return;}
    if(pending)return pending;
    pending=(async()=>{
      onState('requesting');
      try{
        const lock=await request();
        if(!desired()||!visible()){
          await lock.release();onState(desired()?'released':'off');return;
        }
        sentinel=lock;
        lock.addEventListener('release',()=>{
          if(sentinel!==lock)return;
          sentinel=null;
          onState(desired()?'released':'off');
        });
        onState(lock.released?'released':'active');
        if(lock.released)sentinel=null;
      }catch{
        onState(desired()?'denied':'off');
      }
    })();
    try{await pending;}finally{pending=null;}
  }
  return {sync};
}
