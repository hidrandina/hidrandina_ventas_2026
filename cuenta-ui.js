/* HIDRANDINA - Módulo aislado de perfil y cambio de contraseña.
 * Consume exclusivamente las rutas autenticadas existentes del backend.
 * No altera login, permisos, datos documentales ni módulos OM5/UIA.
 */
(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  let busy = false;

  function escapeText(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function ensureModal() {
    if (byId('hdCuentaModal')) return;
    const wrap = document.createElement('div');
    wrap.id = 'hdCuentaModal';
    wrap.className = 'hidden fixed inset-0 z-[90] bg-slate-950/60 p-3 sm:p-6 flex items-center justify-center';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'hdCuentaTitulo');
    wrap.innerHTML = `
      <section class="w-full max-w-xl max-h-[94vh] overflow-y-auto rounded-2xl border border-blue-100 bg-white shadow-2xl">
        <header class="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-t-2xl bg-gradient-to-r from-[#081a47] to-[#1455a8] px-5 py-4 text-white">
          <div>
            <h2 id="hdCuentaTitulo" class="text-lg font-extrabold"><i class="fa-solid fa-user-shield mr-2"></i>Mi perfil</h2>
            <p class="mt-1 text-xs text-blue-100">Información de la cuenta y seguridad de acceso</p>
          </div>
          <button type="button" id="hdCuentaCerrar" class="rounded-lg border border-white/30 px-3 py-2 hover:bg-white/10" aria-label="Cerrar perfil"><i class="fa-solid fa-xmark"></i></button>
        </header>
        <div class="space-y-5 p-5">
          <section class="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
            <h3 class="mb-3 text-sm font-extrabold text-[#123b78]">Datos de usuario</h3>
            <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><dt class="text-xs font-bold text-slate-500">Nombre</dt><dd id="hdCuentaNombre" class="mt-1 break-words text-sm font-semibold text-slate-800">—</dd></div>
              <div><dt class="text-xs font-bold text-slate-500">Usuario</dt><dd id="hdCuentaUsuario" class="mt-1 break-words text-sm font-semibold text-slate-800">—</dd></div>
              <div><dt class="text-xs font-bold text-slate-500">Perfil de acceso</dt><dd id="hdCuentaRol" class="mt-1 break-words text-sm font-semibold text-slate-800">—</dd></div>
              <div><dt class="text-xs font-bold text-slate-500">Correo institucional</dt><dd id="hdCuentaCorreo" class="mt-1 break-words text-sm font-semibold text-slate-800">No registrado</dd></div>
              <div><dt class="text-xs font-bold text-slate-500">Estado</dt><dd id="hdCuentaEstado" class="mt-1 text-sm font-semibold text-emerald-700">—</dd></div>
            </dl>
            <p id="hdCuentaPerfilEstado" class="mt-3 text-xs text-slate-500" role="status" aria-live="polite"></p>
          </section>

          <section class="rounded-xl border border-blue-100 p-4">
            <h3 class="mb-1 text-sm font-extrabold text-[#123b78]"><i class="fa-solid fa-key mr-2"></i>Cambiar contraseña</h3>
            <p class="mb-4 text-xs leading-relaxed text-slate-600">Por seguridad, confirma tu contraseña actual. Al guardar, se cerrará esta sesión y tendrás que ingresar nuevamente.</p>
            <form id="hdCuentaForm" class="space-y-3" autocomplete="off">
              <label class="block text-xs font-bold text-slate-700">Contraseña actual
                <input id="hdCuentaActual" type="password" required maxlength="256" autocomplete="current-password" class="mt-1.5 w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
              </label>
              <label class="block text-xs font-bold text-slate-700">Nueva contraseña
                <input id="hdCuentaNueva" type="password" required maxlength="20" autocomplete="new-password" class="mt-1.5 w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
              </label>
              <label class="block text-xs font-bold text-slate-700">Confirmar nueva contraseña
                <input id="hdCuentaConfirmar" type="password" required maxlength="20" autocomplete="new-password" class="mt-1.5 w-full rounded-lg border border-blue-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
              </label>
              <p class="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">La clave debe tener entre 4 y 20 caracteres, incluir mayúscula, minúscula, número y carácter especial, y no contener espacios.</p>
              <p id="hdCuentaMensaje" class="min-h-5 text-xs font-semibold" role="status" aria-live="polite"></p>
              <div class="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" id="hdCuentaCancelar" class="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Cerrar</button>
                <button type="submit" id="hdCuentaGuardar" class="rounded-lg bg-[#1455c8] px-4 py-2.5 text-sm font-bold text-white shadow hover:bg-[#0f469f] disabled:cursor-wait disabled:opacity-60"><i class="fa-solid fa-lock mr-2"></i>Actualizar contraseña</button>
              </div>
            </form>
          </section>
        </div>
      </section>`;
    document.body.appendChild(wrap);
    byId('hdCuentaCerrar').addEventListener('click', close);
    byId('hdCuentaCancelar').addEventListener('click', close);
    wrap.addEventListener('click', ev => { if (ev.target === wrap) close(); });
    byId('hdCuentaForm').addEventListener('submit', changePassword);
  }

  function sync() {
    const btn = byId('hdCuentaBtn');
    if (!btn) return;
    let authenticated = false;
    try {
      authenticated = !!(window.hidraSessionToken && typeof currentUser !== 'undefined' && currentUser && currentUser.usuario);
    } catch (_) {}
    btn.hidden = !authenticated;
  }

  async function open() {
    if (busy) return;
    if (!window.hidraSessionToken || typeof window.postGateway !== 'function') {
      notify('La sesión no está disponible. Ingresa nuevamente.', 'error');
      return;
    }
    ensureModal();
    byId('hdCuentaModal').classList.remove('hidden');
    byId('hdCuentaPerfilEstado').textContent = 'Consultando perfil...';
    byId('hdCuentaMensaje').textContent = '';
    byId('hdCuentaForm').reset();
    try {
      const result = await window.postGateway({ action: 'hdMiPerfil' });
      const p = result && result.perfil;
      if (!result || !result.success || !p) throw new Error(result?.message || 'No se pudo consultar el perfil.');
      byId('hdCuentaNombre').textContent = p.nombre || '—';
      byId('hdCuentaUsuario').textContent = p.usuario || '—';
      byId('hdCuentaRol').textContent = p.tipo || '—';
      byId('hdCuentaCorreo').textContent = p.correoInstitucional || 'No registrado';
      byId('hdCuentaEstado').textContent = p.estado || 'Activo';
      byId('hdCuentaPerfilEstado').textContent = 'Datos consultados desde la sesión autenticada.';
      byId('hdCuentaActual').focus();
    } catch (error) {
      byId('hdCuentaPerfilEstado').textContent = error.message || 'No se pudo consultar el perfil.';
    }
  }

  function close() {
    const modal = byId('hdCuentaModal');
    if (modal) modal.classList.add('hidden');
    const form = byId('hdCuentaForm');
    if (form) form.reset();
    busy = false;
  }

  function notify(message, type) {
    if (typeof window.hdAviso171_ === 'function') window.hdAviso171_(message, type || 'info');
    else window.alert(message);
  }

  async function changePassword(event) {
    event.preventDefault();
    if (busy) return;
    const actual = byId('hdCuentaActual').value;
    const nueva = byId('hdCuentaNueva').value;
    const confirmar = byId('hdCuentaConfirmar').value;
    const policy = /^(?=.{4,20}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S+$/;
    const message = byId('hdCuentaMensaje');

    if (!actual || !nueva || !confirmar) { message.textContent = 'Completa los tres campos.'; message.className = 'min-h-5 text-xs font-semibold text-rose-700'; return; }
    if (!policy.test(nueva)) { message.textContent = 'La nueva contraseña no cumple los requisitos indicados.'; message.className = 'min-h-5 text-xs font-semibold text-rose-700'; byId('hdCuentaNueva').focus(); return; }
    if (nueva !== confirmar) { message.textContent = 'La confirmación no coincide con la nueva contraseña.'; message.className = 'min-h-5 text-xs font-semibold text-rose-700'; byId('hdCuentaConfirmar').focus(); return; }

    busy = true;
    const button = byId('hdCuentaGuardar');
    button.disabled = true;
    button.textContent = 'Actualizando...';
    message.textContent = 'Verificando y actualizando contraseña...';
    message.className = 'min-h-5 text-xs font-semibold text-blue-700';
    try {
      const result = await window.postGateway({
        action: 'hdCambioClave',
        claveActual: actual,
        claveNueva: nueva,
        confirmarClave: confirmar
      });
      if (!result || !result.success || !result.requiresLogin) throw new Error(result?.message || 'No se pudo actualizar la contraseña.');
      close();
      await logoutSession();
      notify(result.message || 'Contraseña actualizada. Inicia sesión nuevamente.', 'success');
    } catch (error) {
      message.textContent = error.message || 'No se pudo actualizar la contraseña.';
      message.className = 'min-h-5 text-xs font-semibold text-rose-700';
      busy = false;
      button.disabled = false;
      button.innerHTML = '<i class="fa-solid fa-lock mr-2"></i>Actualizar contraseña';
    }
  }

  window.HDCuentaUI = { sync, open, close };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync, { once: true });
  else sync();
})();
