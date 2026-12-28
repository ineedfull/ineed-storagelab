import { nextTick, ref, watch } from "vue";

// Owns object-detail modal context and stale-result guards. Workbench keeps
// connection selection, task refresh, and the overall modal host lifecycle.
export function useWorkbenchObjectDialogs(model, modal, objectBrowser) {
  const shareKind = ref("signed");
  const expires = ref(900);
  const share = ref(null);
  const shareError = ref("");
  const shareBusy = ref(false);
  const versionContext = ref();
  const mutationContext = ref();
  const mutationChanged = ref();
  let shareVersion = 0;

  async function closeMutation() {
    modal.value = "";
    const changed = mutationChanged.value;
    mutationChanged.value = undefined;
    if (
      !changed ||
      model.connectionId.value !== changed.connectionId ||
      model.bucket.value !== changed.bucket
    )
      return;
    await model.browse();
    await nextTick();
    objectBrowser.value?.focusRefresh();
  }

  function openMutation(kind) {
    mutationChanged.value = undefined;
    mutationContext.value = {
      ...model.payload(),
      key: model.focused.value.key,
      kind,
      provider: model.connection.value.provider,
      connectionName: model.connection.value.name,
      readOnly: model.connection.value.readOnly,
    };
    modal.value = "mutation";
  }

  function openVersions(key = "") {
    versionContext.value = {
      ...model.payload(),
      key,
      provider: model.connection.value.provider,
      connectionName: model.connection.value.name,
      readOnly: model.connection.value.readOnly,
    };
    modal.value = "versions";
  }

  function restored(result) {
    if (
      model.connectionId.value === result.connectionId &&
      model.bucket.value === result.bucket
    )
      model.browse();
  }

  function closeShare() {
    shareVersion++;
    modal.value = "";
    share.value = null;
    shareBusy.value = false;
  }

  watch(
    [model.connectionId, model.bucket, model.prefix, model.focused],
    () => {
      if (modal.value === "share") closeShare();
    },
    { flush: "sync" },
  );

  function openShare() {
    share.value = null;
    shareError.value = "";
    modal.value = "share";
  }

  async function generate() {
    if (shareBusy.value) return;
    shareBusy.value = true;
    shareError.value = "";
    const version = ++shareVersion;
    share.value = null;
    try {
      const result = await model.action("shareObject", {
        ...model.payload(),
        key: model.focused.value.key,
        expiresIn: Number(expires.value),
        kind: shareKind.value,
      });
      if (version === shareVersion && modal.value === "share")
        share.value = result;
    } catch (error) {
      if (version === shareVersion) shareError.value = error.message;
    } finally {
      if (version === shareVersion) shareBusy.value = false;
    }
  }

  return {
    shareKind,
    expires,
    share,
    shareError,
    shareBusy,
    versionContext,
    mutationContext,
    mutationChanged,
    closeMutation,
    openMutation,
    openVersions,
    restored,
    closeShare,
    openShare,
    generate,
  };
}
