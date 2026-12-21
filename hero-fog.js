(() => {
  const host = document.getElementById('hero-fog')
  if (!host) return
  const root = document.documentElement
  // The viewport unit vw includes the scrollbar on desktops.
  const fit = () => { host.style.width = root.clientWidth + 'px' }
  fit()
  new ResizeObserver(fit).observe(root)
  if (!window.VANTA?.FOG || !window.THREE) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let fog, inView = false, playing = false, failed = false

  function palette() {
    return root.dataset.theme === 'dark'
      ? {baseColor:0x191b22, lowlightColor:0x353f55, midtoneColor:0x695894, highlightColor:0x3264a6}
      : {baseColor:0xffffff, lowlightColor:0x8eb9f6, midtoneColor:0xa692f4, highlightColor:0x94ccff}
  }

  // Keep the original Vanta shader, with a lower drawing resolution on HiDPI screens.
  function quality() {
    const width = host.clientWidth
    const dpr = window.devicePixelRatio || 1
    const scale = dpr * Math.max(2, Math.sqrt(width * host.clientHeight / 110000))
    return {scale, scaleMobile:Math.max(2.4*dpr, scale), zoom:(width < 760 ? .92 : .77)/dpr}
  }

  // FOG receives pointer coordinates but its stock shader never samples them.
  // Bend the noise field locally, using Vanta's existing input and render loop.
  function addWake(effect) {
    const material = effect.scene.children[0].material
    const anchor = 'st *= zoom;'
    if (!material.fragmentShader.includes(anchor)) return
    const head = new THREE.Vector2(), tail = new THREE.Vector2(), target = new THREE.Vector2()
    const trail = new THREE.Vector4(), field = new THREE.Vector4()
    material.uniforms.uTrail = {value:trail}
    material.uniforms.uField = {value:field}
    material.fragmentShader = `
      uniform vec4 uTrail; // leading and trailing points, normalized
      uniform vec4 uField; // inverse buffer size, aspect, strength
    ` + material.fragmentShader.replace(anchor, `
      st *= zoom;
      // Advect the field past the glider, keeping the cockpit clear.
      st.y *= 1.32;
      st -= vec2(.115, .014) * iTime;
      vec2 metric = vec2(uField.z, 1.);
      vec2 drag = (uTrail.xy - uTrail.zw) * metric;
      vec2 p = (gl_FragCoord.xy * uField.xy - uTrail.xy) * metric;
      float speed = length(drag);
      vec2 motion = drag / (0.14 + speed);
      vec2 offset = p + motion * 0.12;
      float wake = uField.w * (1.0 - smoothstep(0.0, 0.39, length(offset)));
      vec2 eddy = vec2(-offset.y, offset.x);
      st += wake * vec2(0.7, 1.0) * (eddy * 1.5 - motion * 0.255 - offset * 0.42);
    `).replace('float f = fbm(st+r);', `
      float f = fbm(st+r);
      // Gather a little fog as the cursor moves through a clearer patch.
      f += max(0.0, 0.78 - f) * wake * (0.20 + 0.44 * length(motion));
    `)
    material.needsUpdate = true

    let lastMove = -Infinity, lastFrame = 0, strength = 0
    effect.onMouseMove = (x,y) => {
      if (!playing || !Number.isFinite(x+y)) return
      const now = performance.now()
      target.set(x,1-y)
      if (now - lastMove > 1300) {
        head.copy(target)
        tail.copy(target)
      }
      lastMove = now
    }
    effect.onUpdate = () => {
      const now = performance.now()
      const dt = Math.min(64,now-lastFrame)
      lastFrame = now
      if (now-lastMove > 1400 && !strength) return
      head.lerp(target,1-Math.exp(-dt/48))
      tail.lerp(head,1-Math.exp(-dt/215))
      const moving = now-lastMove < 100
      strength += ((moving ? 1 : 0)-strength)*(1-Math.exp(-dt/(moving ? 65 : 280)))
      if (now-lastMove > 1400) strength = 0
      const canvas = effect.renderer.domElement
      trail.set(head.x,head.y,tail.x,tail.y)
      field.set(1/canvas.width,1/canvas.height,canvas.width/canvas.height,strength)
    }
  }

  // Vanta sizes twice per resize and draws before the wake shader is installed.
  // Coalesce those calls for this instance only. The glider still uses stock Three.
  class FogRenderer extends THREE.WebGLRenderer {
    constructor(options) {
      super(options)
      let width,height,ratio
      const draw=this.render
      this.setSize=(w,h)=>{width=w;height=h}
      this.setPixelRatio=dpr=>{
        if(ratio===dpr && this.domElement.width===Math.floor(width*dpr) &&
           this.domElement.height===Math.floor(height*dpr))return
        ratio=dpr
        this.domElement.style.width=width+'px'
        this.domElement.style.height=height+'px'
        this.setDrawingBufferSize(width,height,dpr)
      }
      this.render=(...args)=>{if(fog)draw.apply(this,args)}
    }
  }
  const fogThree=Object.create(THREE,{WebGLRenderer:{value:FogRenderer}})
  function sync() {
    const visible = inView && !document.hidden && !reduced.matches && !failed
    if (visible === playing) return
    playing = visible
    if (!playing) {
      if (fog) cancelAnimationFrame(fog.req)
      host.classList.toggle('live', !!fog && !reduced.matches && !failed)
      return
    }
    if (!fog) {
      try {
        fog = VANTA.FOG({
          el:host, THREE:fogThree, mouseControls:true, touchControls:true,
          gyroControls:false, minHeight:200, minWidth:200, speed:2.8,
          blurFactor:.59, ...quality(), ...palette()
        })
        const canvas = host.querySelector('canvas')
        if (!canvas || !fog.renderer) throw Error('WebGL unavailable')
        addWake(fog)
        fog.renderer.render(fog.scene,fog.camera)
        canvas.addEventListener('webglcontextlost', () => { failed = true; sync() })
        canvas.addEventListener('webglcontextrestored', () => { failed = false; sync() })
      } catch (error) {
        failed = true
        sync()
        console.warn('Using the still hero background.', error)
        return
      }
    } else {
      fog.prevNow = 0
      fog.animationLoop()
    }
    host.classList.add('live')
  }

  // Prepare the two WebGL layers before the entrance timeline starts.
  if((!location.hash||['#hero','#content'].includes(location.hash)) && host.getBoundingClientRect().bottom>80){
    inView=true
    sync()
  }
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .05
    sync()
  }, {rootMargin:'-80px 0px 0px', threshold:.05}).observe(host)
  window.addEventListener('pagehide',()=>{inView=false;sync()})
  window.addEventListener('pageshow',e=>{
    if(e.persisted){inView=host.getBoundingClientRect().bottom>80;sync()}
  })
  document.addEventListener('visibilitychange', sync)
  reduced.addEventListener('change', () => {
    host.classList.toggle('live', !!fog && !reduced.matches && !failed)
    sync()
  })
  new MutationObserver(() => { if (fog && !failed) fog.setOptions(palette()) })
    .observe(root, {attributes:true, attributeFilter:['data-theme']})
  new ResizeObserver(() => {
    if (fog && !failed) {
      fog.setOptions(quality())
      fog.resize()
    }
  }).observe(host)
})()
