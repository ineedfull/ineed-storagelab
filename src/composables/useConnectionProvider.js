import { computed, ref, watch } from "vue";
import {
  getSelectableProviders,
  getProvider,
  buildProviderConfig,
  migrateLegacyConnection,
} from "../domain/providers.js";

// Owns provider-specific draft behavior for ConnectionDialog. The caller still
// owns the draft object, credentials, save lifecycle, and dialog focus.
export function useConnectionProvider(props, draft) {
  const selectableProviders = computed(() =>
    getSelectableProviders(props.connection?.provider),
  );
  const provider = computed(() => getProvider(draft.provider));
  const isNative = computed(() =>
    ["oss", "obs", "cos-native", "tos-native"].includes(draft.provider),
  );
  const regionLabel = computed(() => (isNative.value ? "区域" : "签名区域"));
  const migrationNotice = ref("");
  const migrationName = computed(
    () => ({ aliyun: "OSS", cos: "COS", tos: "TOS" })[draft.provider],
  );
  const location = ref(
    draft.provider === "r2"
      ? "auto"
      : draft.provider === "spaces"
        ? new URL(draft.endpoint).hostname.split(".")[0]
        : draft.region || provider.value.location,
  );
  const accountId = ref(
    draft.endpoint.match(
      /^https:\/\/([a-f0-9]{32})\.r2\.cloudflarestorage\.com/i,
    )?.[1] ?? "",
  );
  const presetError = ref("");
  const presetNotice = ref("");

  watch(
    () => draft.provider,
    () => {
      location.value = provider.value.location;
      if (["obs", "cos-native"].includes(draft.provider))
        draft.forcePathStyle = false;
      if (!["oss", "cos-native", "tos-native"].includes(draft.provider))
        migrationNotice.value = "";
      accountId.value = "";
      presetError.value = "";
      presetNotice.value = "";
    },
  );

  function migrateLegacy() {
    const result = migrateLegacyConnection(draft);
    Object.assign(draft, result.connection);
    migrationNotice.value = result.notice;
  }

  function applyProvider() {
    presetError.value = "";
    presetNotice.value = "";
    try {
      Object.assign(
        draft,
        buildProviderConfig(draft.provider, {
          location: location.value,
          accountId: accountId.value,
        }),
      );
      presetNotice.value = `已应用 Endpoint、${regionLabel.value}和寻址方式，请核对后保存。`;
    } catch (e) {
      presetError.value = e.message;
    }
  }

  return {
    selectableProviders,
    provider,
    isNative,
    regionLabel,
    migrationNotice,
    migrationName,
    location,
    accountId,
    presetError,
    presetNotice,
    migrateLegacy,
    applyProvider,
  };
}
