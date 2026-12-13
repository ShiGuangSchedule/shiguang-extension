/** 本地适配器在仓库中的定位信息 */
export interface LocalAdapterRef {
  schoolId: string;
  adapterId: string;
  resourceFolder: string;
  assetJsPath: string;
}

/** 应用推送的适配器 */
export interface PushedAdapter {
  name: string;
  code: string;
  importUrl?: string;
  maintainer?: string;
}

/** 本地仓库载入的适配器 */
export interface LocalAdapter {
  name: string;
  code: string;
  schoolId: string;
  adapterId: string;
  description: string;
  filePath: string;
  maintainer?: string;
  importUrl?: string;
  ref: LocalAdapterRef;
}

export type AdapterUnit = PushedAdapter | LocalAdapter;
