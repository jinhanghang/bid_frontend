import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { ElButton, ElCheckbox, ElInput, ElMessage, ElMessageBox, ElNotification, ElOption, ElSelect, ElTag, genFileId } from '@/plugins/element-plus-api'
import { notifyRequestError } from '@/utils/errorNotify'
import ImageLibraryPicker from '@/components/ImageLibraryPicker.vue'
import SectionContentPreview from '@/components/SectionContentPreview.vue'
import { normalizeStreamErrorMessage } from '@/utils/streamError'
import { createSerialPoller } from '@/utils/serialPoller'
import { listKnowledgeBases } from '@/api/knowledge'
import { listDocumentModels } from '@/api/aiDocument'
import { pageEnterprises } from '@/api/enterprise'
import { pageUsers } from '@/api/systemUser'
import { ArrowDown, Close, Delete, Document, EditPen, Loading, Plus, Refresh, Search, SortDown, SortUp, UploadFilled } from '@element-plus/icons-vue'
import {
  enterBidDocument,
  bindBidProjectCompanyMaterial,
  fillBidDocument,
  getBidDocument,
  listBidProjectCompanyMaterialOptions,
  saveBidDocument,
  reviewBidDocument,
  validateBidDocument,
  exportBidDocumentWord,
  exportBidDocumentMarkdown,
  unbindBidProjectCompanyMaterial,
  autoFillBidProjectBasicInfo,
  applyBidProjectTechnicalWordPreset,
  deleteBidProject,
  enterTechnicalSolution,
  startBidProjectTechnicalExportTask,
  getBidProjectTechnicalExportTask,
  generateBidProjectTechnicalFull,
  generateBidProjectTechnicalOutline,
  getBidProjectTechnicalTask,
  cancelBidProjectTechnicalTask,
  getBidProjectTechnicalSolution,
  getBidProjectTechnicalVersion,
  listBidProjectTechnicalVersions,
  restoreBidProjectTechnicalVersion,
  restoreBidProjectTechnicalVersionSection,
  getBidProjectWorkflow,
  downloadFileResource,
  pageBidProjects,
  rewriteBidProjectTechnicalFull,
  retryBidProjectTechnicalFailedSections,
  startReadTenderProject,
  setBidProjectEnterprise,
  streamBidProjectTechnicalSection,
  streamBidProjectTechnicalWritingDirection,
  uploadTenderProject,
  uploadTenderToExistingProject,
  saveBidProjectTechnicalOverallWritingRequirement,
  updateBidProjectTechnicalOutlineWordCount,
  batchUpdateBidProjectTechnicalOutlineWordCount,
  updateBidProjectTechnicalWritingConfig,
  addBidProjectTechnicalOutlineNode,
  deleteBidProjectTechnicalOutlineNodes,
  moveBidProjectTechnicalOutlineNode,
  updateBidProjectTechnicalSectionContent,
  getBidProjectTechnicalQualityCheck,
  getBidProjectTechnicalWordCountStats,
  getBidProjectTechnicalConsistencyPackage,
  getBidProjectTechnicalDuplicateCheck,
  compressBidProjectTechnicalDuplicateSections,
  reviewBidProjectTechnicalByAi,
  getBidProjectTenderAnalysis,
  analyzeBidProjectTender
} from '@/api/bidProject'
import { batchUpdateBidProjectTechnicalAllOutlineWordCount } from '@/api/technicalWordCount'
import {
  getCurrentUserRunningAiTask,
  getRequirementExtract,
  rebuildRequirementExtract,
  updateRequirementExtractSummary,
  createRequirementScoreItem,
  updateRequirementScoreItem,
  deleteRequirementScoreItem,
  createRequirementItem,
  updateRequirementItem,
  deleteRequirementItem,
  syncRequirementExtractToOutline
} from '@/api/aiSolution'
import {
  TECH_STEPS,
  isTechnicalTaskRunningStatus,
  normalizeTechnicalTaskStatus,
  resolveTechnicalWorkflowState,
  technicalTaskResultMessage,
  technicalWorkflowAlert,
  technicalWorkflowLabel,
  technicalWorkflowStep
} from './useTechnicalBidWorkflow'

export function useBidProjectPage() {
const router = useRouter()
const route = useRoute()
const bodyEntryProjectId = route.query.doc === 'TECHNICAL_SOLUTION' && typeof route.query.projectId === 'string'
  ? route.query.projectId
  : ''
const bodyEntryState = ref(bodyEntryProjectId ? 'loading' : '')

const auth = useAuthStore()

const keyword = ref('')

const projectLoading = ref(false)

const projectAppendLoading = ref(false)

const projects = ref([])

const selectedProject = ref(null)

let projectSelectionVersion = 0

const projectListScrollbar = ref()

const projectPager = reactive({ page: 1, size: 20, total: 0 })

const expandedProjectId = ref('')

const workflow = ref(null)

const activeDoc = ref('')

const uploadFiles = ref([])

const uploadRef = ref()

const technicalTenderInputRef = ref()

const technicalTenderUploading = ref(false)

const readTenderLoading = ref(false)

const autoFillLoading = ref(false)

const bidDocumentLoading = ref(false)

const bidDocumentFilling = ref(false)

const bidDocumentSaving = ref(false)

const bidDocumentReviewSaving = ref(false)

const bidDocumentExporting = ref(false)

const bidDocumentValidationVisible = ref(false)

const bidDocumentValidationResult = ref(null)

const bidDocumentValidationBlockers = computed(() => (bidDocumentValidationResult.value?.issues || []).filter((item) => item?.level === 'BLOCKER'))

const bidDocumentValidationWarnings = computed(() => (bidDocumentValidationResult.value?.issues || []).filter((item) => item?.level === 'WARNING'))

const bidDocumentDraft = ref('')

const bidDocumentReviewForm = reactive({ reviewStatus: 'PENDING', reviewOpinion: '' })

const bidDocumentDetail = ref(null)

const companyMaterialOptions = ref([])

const companyMaterialDialog = reactive({ visible: false, loading: false, saving: false, selectedId: null })

const tenderAnalysisDialog = reactive({ visible: false, loading: false })

const tenderAnalysis = ref(null)

const tenderAnalysisKnowledgeIds = ref([])

const enterpriseOptions = ref([])

const ownerUserOptions = ref([])

const enterpriseLoading = ref(false)

const enterpriseKeywordTimer = ref(null)

const timer = ref(null)

const poller = ref(null)

const technicalOutlinePoller = ref(null)

const technicalOutlinePendingProjectId = ref('')

const technicalTaskPoller = ref(null)

const technicalTaskPending = reactive({ projectId: '', taskId: '' })

const technicalTaskPollingBusy = ref(false)

const technicalTaskPollErrorCount = ref(0)

const technicalTaskPollTick = ref(0)

const technicalTaskLastFinishedNodes = ref(-1)

let technicalTaskLastDetailRefreshAt = 0

const technicalTaskCanceling = ref(false)

const technicalTaskTerminalNotifiedIds = new Set()

const globalAiRunningTask = ref(null)

let globalAiTaskPoller = null

const GLOBAL_AI_TASK_POLL_INTERVAL_MS = 15000

const GLOBAL_AI_TASK_MIN_INTERVAL_MS = 3500

const TECHNICAL_TASK_POLL_INTERVAL_MS = 4000

const TECHNICAL_OUTLINE_POLL_INTERVAL_MS = 5000

let globalAiRunningTaskPromise = null

let lastGlobalAiRunningTaskAt = 0

let technicalSolutionRequestPromise = null

let technicalSolutionRequestProjectId = ''

let workflowRefreshPromise = null

let workflowRefreshProjectId = ''

const technicalOutlinePollingBusy = ref(false)

const technicalOutlinePollErrorCount = ref(0)

const technicalSolutionLoadErrorCount = ref(0)

const TECH_OUTLINE_PENDING_KEY = 'ai_bid_technical_outline_pending_project_id'

const TECH_TASK_PENDING_KEY = 'ai_bid_technical_task_pending'

const TECH_GENERATION_TIMING_KEY = 'ai_bid_technical_generation_timing'

const technicalGenerationClock = ref(Date.now())

let technicalGenerationClockTimer = null

const technicalGenerationTiming = reactive({
  projectId: '',
  taskId: '',
  taskType: '',
  status: '',
  startedAt: 0,
  finishedAt: 0
})

const lastAutoExtractParseKey = ref('')

const wordPresetVisible = ref(false)

const wordPresetSaving = ref(false)

const wordPresetNextAction = ref(null)

// 后台任务可以继续轮询，但只影响其所属项目的页面状态。
const fullGeneratingProjects = reactive({})

const fullGenerating = computed(() => Boolean(fullGeneratingProjects[String(selectedProject.value?.id || '')]))

function setTechnicalFullGenerating(projectId, generating) {
  const id = String(projectId || '')
  if (!id) return
  if (generating) fullGeneratingProjects[id] = true
  else delete fullGeneratingProjects[id]
}

const exportingWord = ref(false)

const wordPreset = reactive({ mode: '', wordCount: null })

const wordPresetSelectionValid = computed(() => wordPreset.mode === 'AUTO' || (wordPreset.mode === 'FIXED' && Number(wordPreset.wordCount || 0) > 0))

const selectedTechnicalLeaf = ref(null)

const technicalAutoPreviewFollow = ref(true)

const technicalManualSelectedLeafId = ref('')

const technicalEditMode = ref(false)

const technicalEditTab = ref('word')

const technicalDeleteIds = ref([])

const technicalAddNodeVisible = ref(false)

const technicalAddBaseNode = ref(null)

const technicalAddNodeForm = reactive({ title: '', insertType: 'CHILD', targetWordCount: null })

const technicalOverallWritingRequirement = ref('')

const technicalStreamingOutlineId = ref(null)

const technicalSectionContentEditMode = ref(false)

const technicalSectionContentDraft = ref('')
const technicalSectionContentBase = ref('')

const technicalSectionContentSaving = ref(false)

const technicalSectionEditorRef = ref(null)
let technicalImageInsertTarget = null

const imagePickerVisible = ref(false)

const sectionNode = ref(null)

const sectionDialogVisible = ref(false)

const sectionGenerating = ref(false)

const sectionOptimizing = ref('')

const sectionOptimizingNodeId = ref('')

const sectionStreamingText = ref('')

const technicalShortenDialogVisible = ref(false)

const technicalShortenTargetMode = ref('300')

const technicalShortenCustomWordCount = ref(300)

const technicalShortenPresetOptions = [300, 600, 900, 1200]

const wordOptions = [300, 600, 900, 1200, 1800, 2700, 3600, 4500, 5400, 6300, 7200, 8100, 9000, 9900]

const technicalAllWordCount = ref('')
const technicalAllWordUpdating = ref(false)
// 目标字数属于章节配置，已生成章节也允许调整；调整后由用户决定是否重新生成。
const technicalEditableLeafCount = computed(() => technicalLeafNodes.value.length)

function normalizeTargetWordCount(value) {
  if (value === 'AUTO' || value === '' || value === null || value === undefined) return null
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? count : null
}

const sectionForm = reactive({
  title: '',
  targetWordCount: null,
  chartLevel: 'NONE',
  tableLevel: 'NONE',
  imageLevel: 'NONE',
  knowledgeIds: '',
  fileResourceIds: '',
  writingDirection: '',
  writingRequirement: '',
  writingStyle: 'GENERAL',
  overwrite: true
})

const DEFAULT_BLIND_BID_REQUIREMENT = '输出内容中不得出现投标人的名称、企业标识、人员名称、企业独享的符号或图案等任何可识别投标人身份的信息。不得在页眉、页脚、正文、表格、图片说明、附件名称中出现可识别投标人身份的信息。'

const fullGenerateForm = reactive({
  knowledgeIds: [],
  blindBidEnabled: false,
  blindBidRequirement: '',
  generationProfile: 'STANDARD',
  writingStyle: 'GENERAL',
  contentDepth: 'STANDARD',
  illustrationMode: 'TEXT',
})

const fullGenerateSettingVisible = ref(false)

const fullGenerateAction = ref('GENERATE')

const knowledgeSelectorVisible = ref(false)

const knowledgeLoading = ref(false)

const knowledgeKeyword = ref('')

const knowledgeBaseList = ref([])

const tempSelectedKnowledgeIds = ref([])

const knowledgeSelectorTarget = ref('full')

const selectedKnowledgeBaseCache = ref([])

const selectedKnowledgeBases = computed(() => buildSelectedKnowledgeBases(fullGenerateForm.knowledgeIds || []))

const selectedSectionKnowledgeBases = computed(() => buildSelectedKnowledgeBases(parseKnowledgeIds(sectionForm.knowledgeIds)))

const selectedTenderAnalysisKnowledgeBases = computed(() => buildSelectedKnowledgeBases(tenderAnalysisKnowledgeIds.value || []))

const technicalVersionDialogVisible = ref(false)

const technicalVersionLoading = ref(false)

const technicalVersionRestoring = ref(false)

const technicalVersionList = ref([])

const selectedTechnicalVersion = ref(null)

const selectedTechnicalVersionSnapshot = computed(() => parseVersionSnapshot(selectedTechnicalVersion.value?.snapshotJson))

const technicalRequirementExtractVisible = ref(false)

const technicalRequirementExtractLoading = ref(false)

const technicalRequirementExtractRebuilding = ref(false)

const technicalRequirementOutlineSyncing = ref(false)

const technicalRequirementExtract = ref({ hasExtract: false, extract: null, scoreItems: [], requirementItems: [], requirementTypeCounts: {} })

const technicalExtractSummaryDialogVisible = ref(false)

const technicalExtractSummarySaving = ref(false)

const technicalScoreItemDialogVisible = ref(false)

const technicalScoreItemSaving = ref(false)

const technicalScoreItemEditingId = ref('')

const technicalRequirementItemDialogVisible = ref(false)

const technicalRequirementItemSaving = ref(false)

const technicalRequirementItemEditingId = ref('')

const technicalExtractSummaryForm = reactive({
  projectName: '',
  buyerName: '',
  budgetAmount: '',
  periodRequirement: '',
  bidDeadline: '',
  technicalSummary: '',
  businessSummary: '',
  serviceSummary: '',
  qualificationSummary: '',
  riskSummary: '',
  forbiddenSummary: ''
})

const technicalScoreItemForm = reactive({
  itemName: '',
  scoreText: '',
  requirementText: '',
  responseStrategy: '',
  suggestedChapter: '',
  sortNo: 1
})

const technicalRequirementItemForm = reactive({
  requirementType: 'TECHNICAL',
  requirementTitle: '',
  requirementText: '',
  mandatory: true,
  riskLevel: 'LOW',
  suggestedResponse: '',
  suggestedChapter: '',
  sortNo: 1
})

const technicalQualityCheckVisible = ref(false)

const technicalQualityCheckLoading = ref(false)

const technicalQualityCheckData = ref({ items: [], totalSections: 0, checkedSections: 0, averageScore: 0, excellentSections: 0, usableSections: 0, attentionSections: 0, rewriteSections: 0, noQualityLogSections: 0 })

const technicalWordCountVisible = ref(false)

const technicalWordCountLoading = ref(false)

const technicalWordCountStats = ref({ items: [] })

const technicalDuplicateCheckData = ref({ duplicates: [] })

const technicalDuplicateCompressing = ref(false)

const technicalReviewVisible = ref(false)

const technicalReviewLoading = ref(false)

const technicalConsistencyPackage = ref(null)

const technicalReviewResult = ref(null)

let technicalRequirementExtractTimer = null

const requirementTypeOptions = [
  { label: '技术', value: 'TECHNICAL' },
  { label: '商务', value: 'BUSINESS' },
  { label: '服务', value: 'SERVICE' },
  { label: '资格', value: 'QUALIFICATION' },
  { label: '交付', value: 'DELIVERY' },
  { label: '验收', value: 'ACCEPTANCE' },
  { label: '风险', value: 'RISK' },
  { label: '其他', value: 'OTHER' }
]

const riskLevelOptions = [
  { label: '低', value: 'LOW' },
  { label: '中', value: 'MEDIUM' },
  { label: '高', value: 'HIGH' }
]

const createDialog = reactive({
  visible: false,
  loading: false,
  enterpriseId: null,
  ownerUserId: null
})

const enterpriseBindDialog = reactive({
  visible: false,
  enterpriseId: null,
  saving: false
})

const techSteps = TECH_STEPS

const aiLevels = [
  { value: 'BASIC', label: '快速生成', desc: '减少增强步骤，适合常规文档与快速出稿。' },
  { value: 'STANDARD', label: '标准生成', desc: '增加关键质量校验与结构优化。' },
  { value: 'FLAGSHIP', label: '深度生成', desc: '增强评分项对齐、完整性检查和审稿建议。' }
]

const aiModels = ref([])
const aiModelsLoading = ref(false)

function providerName(provider) {
  return ({ doubao: '豆包', bailian: '千问', qwen: '千问', openai: 'OpenAI', deepseek: 'DeepSeek' }[String(provider || '').toLowerCase()] || provider || 'AI模型')
}

function aiModelLabel(model) {
  return model?.displayName || providerName(model?.provider) || model?.modelName || 'AI模型'
}

async function loadAiModels() {
  aiModelsLoading.value = true
  try {
    aiModels.value = await listDocumentModels() || []
    if (!technicalForm.modelConfigId && aiModels.value.length) {
      technicalForm.modelConfigId = (aiModels.value.find(item => item.defaultFlag) || aiModels.value[0]).id
    }
  } finally {
    aiModelsLoading.value = false
  }
}

const technicalSubTypeMap = {
  SERVICE: ['物业管理', '审计服务', '广告印刷', '车辆维修', '医疗服务', '咨询服务', '运维服务'],
  ENGINEERING: ['房建工程', '拆除工程', '水利工程', '市政工程', '电信工程', '装饰装修工程', '园林绿化工程'],
  GOODS: ['食堂采购', '安防设备', '百货采购', '建筑采购', '水果采购', '生活用品', '办公设备', '设备采购'],
  SUPERVISION: ['房建监理', '市政监理', '水利监理'],
  IT: ['软件开发', '信息安全', '系统集成', '运维服务'],
  OTHER: ['其他']
}

const technicalStep = ref(1)

const technicalMode = ref('PRECISE')

const technicalGeneratingOutline = ref(false)

const technicalSolution = ref(null)

const technicalOutlines = ref([])

const isCurrentTechnicalOutlineGenerating = computed(() => {
  return technicalGeneratingOutline.value
    && String(technicalOutlinePendingProjectId.value || '') === String(selectedProject.value?.id || '')
})

const technicalForm = reactive({
  solutionType: 'SERVICE',
  solutionSubType: '不限',
  aiLevel: 'BASIC',
  modelConfigId: '',
  solutionName: '',
  outlineWritingDirection: '',
  purchaseRequirement: '',
  scoreRequirement: '',
  knowledgeIds: [],
  outlineMode: 'SCORE_ITEM',
  outlineRequirement: '',
  targetPageCount: null,
  targetTotalWordCount: null,
  longOutlinePreset: 0
})

const technicalSubTypes = computed(() => technicalSubTypeMap[technicalForm.solutionType] || [])

watch(() => technicalForm.solutionType, () => {
  const allowed = technicalSubTypes.value || []
  if (technicalForm.solutionSubType !== '不限' && !allowed.includes(technicalForm.solutionSubType)) {
    technicalForm.solutionSubType = '不限'
  }
})

watch(() => technicalForm.longOutlinePreset, (value) => {
  const words = Number(value || 0)
  if (words > 0) {
    technicalForm.targetTotalWordCount = words
    technicalForm.targetPageCount = Math.ceil(words / 650)
  } else if (words === 0) {
    technicalForm.targetTotalWordCount = null
    technicalForm.targetPageCount = null
  }
})

function applyTechnicalTargetPages(value) {
  const pages = Number(value || 0)
  technicalForm.longOutlinePreset = -1
  technicalForm.targetPageCount = pages > 0 ? pages : null
  technicalForm.targetTotalWordCount = pages > 0 ? Math.min(400000, Math.round(pages * 650)) : null
}

function resetTechnicalWorkspace() {
  // 切换项目 / 新建项目后必须清空技术方案临时态，避免上一个项目的采购需求、评分标准、目录继续残留。
  technicalStep.value = 1
  technicalMode.value = 'PRECISE'
  technicalSolution.value = null
  technicalOutlines.value = []
  selectedTechnicalLeaf.value = null
  technicalAutoPreviewFollow.value = true
  technicalManualSelectedLeafId.value = ''
  sectionNode.value = null
  sectionDialogVisible.value = false
  sectionStreamingText.value = ''
  sectionOptimizing.value = ''
  sectionOptimizingNodeId.value = ''
  lastAutoExtractParseKey.value = ''
  Object.assign(technicalForm, {
    solutionType: 'SERVICE',
    solutionSubType: '不限',
    aiLevel: 'BASIC',
    modelConfigId: (aiModels.value.find(item => item.defaultFlag) || aiModels.value[0])?.id || '',
    solutionName: '',
    outlineWritingDirection: '',
    purchaseRequirement: '',
    scoreRequirement: '',
    knowledgeIds: [],
    outlineMode: 'SCORE_ITEM',
    outlineRequirement: '',
    targetPageCount: null,
    targetTotalWordCount: null,
    longOutlinePreset: 0
  })
  resetBidDocumentWorkspace()
}

function resetBidDocumentWorkspace() {
  bidDocumentDetail.value = null
  bidDocumentDraft.value = ''
  bidDocumentValidationVisible.value = false
  bidDocumentValidationResult.value = null
  companyMaterialOptions.value = []
  Object.assign(companyMaterialDialog, { visible: false, loading: false, saving: false, selectedId: null })
}

const workflowDocuments = computed(() => buildWorkflowDocuments())

const parseReportText = computed(() => workflow.value?.parseReportText || selectedProject.value?.parseReportText || '')

const parseProgress = computed(() => Number(workflow.value?.parseTask?.progress || 0))

const hasTenderFile = computed(() => Boolean(
  selectedProject.value?.tenderFileId
  || selectedProject.value?.tenderFileName
  || workflow.value?.project?.tenderFileId
  || workflow.value?.project?.tenderFileName
  || workflow.value?.parseTask?.fileResourceId
  || workflow.value?.parseTask?.fileName
))

const tenderFileDisplayName = computed(() =>
  selectedProject.value?.tenderFileName
  || workflow.value?.project?.tenderFileName
  || workflow.value?.parseTask?.fileName
  || '尚未上传招标文件'
)

const isParseRunning = computed(() => ['PARSING', 'EXTRACTING'].includes(String(workflow.value?.parseTask?.status || selectedProject.value?.parseStatus || '').toUpperCase()))

const isParseSuccess = computed(() => String(selectedProject.value?.parseStatus || '').toUpperCase() === 'SUCCESS' || String(workflow.value?.parseTask?.status || '').toUpperCase() === 'SUCCESS')

const parseStatusLabel = computed(() => {
  const doc = workflowDocuments.value.find((item) => item.type === 'PARSE_REPORT')
  return doc?.statusLabel || '-'
})

const isPlatformUser = computed(() => {
  const roles = auth.roleCodes || []
  return roles.includes('SUPERADMIN') || roles.includes('PLATFORMADMIN') || roles.includes('SUPER_ADMIN') || roles.includes('PLATFORM_ADMIN')
})

const hasCompanyMaterial = computed(() => Boolean(selectedProject.value?.companyMaterialId))

const bidDocumentContent = computed(() => bidDocumentDetail.value?.content || selectedProject.value?.contentMarkdown || '')

const bidDocAnalysis = computed(() => bidDocumentDetail.value?.tenderAnalysis || tenderAnalysis.value || null)

const bidDocumentStatusLabel = computed(() => {
  const status = String(bidDocumentDetail.value?.bidDocStatus || selectedProject.value?.bidDocStatus || '').toUpperCase()
  if (status === 'DONE') return '已生成'
  if (status === 'FILLING') return '生成中'
  if (status === 'FAILED') return '生成失败'
  if (status === 'WAIT_CREATE') return '待填空'
  return '待解析'
})

const canFillBidDocument = computed(() => isParseSuccess.value && hasCompanyMaterial.value && !bidDocumentFilling.value)

const technicalOutlineLeafCount = computed(() => {
  let count = 0
  technicalOutlines.value.forEach((chapter) => {
    ;(chapter.children || []).forEach((section) => {
      count += (section.children || []).length
    })
  })
  return count
})

const technicalLeafNodes = computed(() => flattenTechnicalLeaves(technicalOutlines.value))

const technicalFinishedLeafCount = computed(() => technicalLeafNodes.value.filter(isTechnicalLeafDone).length)

const technicalRetryableLeafNodes = computed(() => technicalLeafNodes.value.filter(isTechnicalLeafRetryable))

const technicalRetryableLeafCount = computed(() => technicalRetryableLeafNodes.value.length)

const canRetryTechnicalFailedSections = computed(() => {
  return !!selectedProject.value?.id
    && technicalOutlines.value.length > 0
    && technicalRetryableLeafCount.value > 0
    && !isCurrentTechnicalOutlineGenerating.value
    && !isTechnicalBusy.value
})

const technicalGeneratePercent = computed(() => {
  const task = technicalSolution.value?.runningTask
  if (task && isTechnicalTaskRunningStatus(task.status)) {
    return Math.min(100, Math.max(0, Number(task.progress || 0)))
  }
  const total = technicalLeafNodes.value.length
  if (!total) return 0
  return Math.round((technicalFinishedLeafCount.value / total) * 100)
})

const technicalTargetWordCount = computed(() => {
  const fromSolution = Number(technicalSolution.value?.targetWordCount || technicalSolution.value?.targetWords || 0)
  if (fromSolution > 0) return fromSolution
  return technicalLeafNodes.value.reduce((sum, node) => sum + Number(node.wordCount || node.targetWordCount || 0), 0)
})

const technicalHasFlexibleWordCount = computed(() => technicalLeafNodes.value.some((node) => {
  const target = node?.targetWordCount ?? node?.wordCount ?? node?.section?.targetWordCount
  return target == null || Number(target) <= 0
}))

const technicalActualWordCount = computed(() => {
  const fromSolution = Number(technicalSolution.value?.actualWordCount || technicalSolution.value?.generatedWordCount || technicalSolution.value?.generatedWords || 0)
  if (fromSolution > 0) return fromSolution
  return technicalLeafNodes.value.reduce((sum, node) => sum + Number(node.actualWordCount || 0), 0)
})

function estimatePageCount(words) {
  const count = Number(words || 0)
  if (count <= 0) return 0
  return Math.max(1, Math.ceil(count / (Number(technicalSolution.value?.pageBudget?.wordsPerPage) || 650)))
}

const technicalTargetPageCount = computed(() => {
  const fromSolution = Number(technicalSolution.value?.estimatePages || technicalSolution.value?.estimatedPageCount || technicalSolution.value?.targetPageCount || 0)
  return fromSolution > 0 ? fromSolution : estimatePageCount(technicalTargetWordCount.value)
})

const technicalActualPageCount = computed(() => {
  const fromSolution = Number(technicalSolution.value?.actualPages || technicalSolution.value?.actualPageCount || technicalSolution.value?.generatedPageCount || 0)
  return fromSolution > 0 ? fromSolution : estimatePageCount(technicalActualWordCount.value)
})

const showTechnicalStats = computed(() => {
  return technicalOutlines.value.length > 0
    || technicalTargetWordCount.value > 0
    || technicalActualWordCount.value > 0
})

const technicalWorkflowState = computed(() => resolveTechnicalWorkflowState({
  backendStatus: selectedProject.value?.technicalStatus || workflow.value?.project?.technicalStatus,
  solutionStatus: technicalSolution.value?.status,
  hasOutlines: technicalOutlines.value.length > 0,
  purchaseRequirement: technicalForm.purchaseRequirement,
  aiLevel: technicalForm.aiLevel || technicalSolution.value?.aiLevel,
  generatingOutline: isCurrentTechnicalOutlineGenerating.value,
  fullGenerating: fullGenerating.value || isTechnicalRunningByBackend.value,
  totalLeafCount: technicalLeafNodes.value.length,
  finishedLeafCount: technicalFinishedLeafCount.value,
  hasWordCount: technicalTargetWordCount.value > 0
}))

const technicalActiveStep = computed(() => Math.max(technicalStep.value || 1, technicalWorkflowStep(technicalWorkflowState.value)))

const technicalWorkflowStatusText = computed(() => technicalWorkflowLabel(technicalWorkflowState.value))

const technicalWorkflowAlertData = computed(() => technicalWorkflowAlert(technicalWorkflowState.value))

const technicalGeneratedView = computed(() => {
  return technicalOutlines.value.length > 0
    || isCurrentTechnicalOutlineGenerating.value
    || ['OUTLINE_GENERATING', 'OUTLINE_READY', 'WORD_COUNT_READY', 'CONTENT_GENERATING', 'PARTIAL', 'DONE', 'FAILED', 'TIMEOUT'].includes(String(technicalWorkflowState.value || '').toUpperCase())
    || fullGenerating.value
    || isTechnicalRunningByBackend.value
})

const selectedTechnicalLeafContent = computed(() => getTechnicalLeafContent(selectedTechnicalLeaf.value))

const technicalSectionContentDirty = computed(() => normalizeSectionContent(technicalSectionContentDraft.value) !== normalizeSectionContent(selectedTechnicalLeafContent.value))

const technicalSectionEditorWordCount = computed(() => countTextWords(technicalSectionContentDraft.value || ''))

const selectedTechnicalLeafDisplayContent = computed(() => {
  const streaming = String(sectionStreamingText.value || '')
  if (isTechnicalNodeOptimizing(selectedTechnicalLeaf.value) && streaming.trim()) {
    return streaming
  }
  return selectedTechnicalLeafContent.value
})

const canEditTechnicalOutline = computed(() => {
  return technicalOutlines.value.length > 0
    && !isCurrentTechnicalOutlineGenerating.value
    && !isTechnicalBusy.value
})

const canCopyTechnicalSection = computed(() => {
  return !!selectedTechnicalLeaf.value?.id
    && !!selectedTechnicalLeafDisplayContent.value
    && !isTechnicalBusy.value
})

const canEditTechnicalSectionContent = computed(() => {
  return !!selectedTechnicalLeaf.value?.id
    && !!selectedTechnicalLeafContent.value
    && !isTechnicalBusy.value
    && !sectionGenerating.value
    && !sectionOptimizing.value
})

const canInsertTechnicalImage = computed(() => {
  return !!selectedTechnicalLeaf.value?.id
    && !!selectedTechnicalLeafContent.value
    && !isTechnicalBusy.value
    && !sectionGenerating.value
    && !sectionOptimizing.value
    && !technicalSectionContentSaving.value
})

const canOptimizeTechnicalSection = computed(() => {
  return !!selectedTechnicalLeaf.value?.id
    && !!selectedTechnicalLeafContent.value
    && !technicalSectionContentEditMode.value
    && !isTechnicalBusy.value
    && !sectionGenerating.value
    && !sectionOptimizing.value
})

const canGenerateTechnicalContent = computed(() => {
  const allGenerated = technicalLeafNodes.value.length > 0 && technicalLeafNodes.value.every(isTechnicalLeafDone)
  return !!selectedProject.value?.id
    && technicalOutlines.value.length > 0
    && !allGenerated
    && !isCurrentTechnicalOutlineGenerating.value
    && !isTechnicalBusy.value
})

const canRewriteTechnicalAll = computed(() => {
  return !!selectedProject.value?.id
    && technicalOutlines.value.length > 0
    && technicalFinishedLeafCount.value > 0
    && !isCurrentTechnicalOutlineGenerating.value
    && !isTechnicalBusy.value
})

const canExportTechnicalWord = computed(() => {
  if (!technicalOutlines.value.length) return false
  if (isTechnicalBusy.value) return false
  if (technicalSolution.value?.canExport === true) return true
  return technicalLeafNodes.value.length > 0 && technicalLeafNodes.value.every(isTechnicalLeafDone)
})

const isGlobalAiTaskRunning = computed(() => ['WAITING', 'RUNNING'].includes(String(globalAiRunningTask.value?.status || '').toUpperCase()))

const isGlobalAiTaskForCurrentTechnicalSolution = computed(() => {
  const currentSolutionId = String(technicalSolution.value?.id || '')
  return !!currentSolutionId && String(globalAiRunningTask.value?.solutionId || '') === currentSolutionId
})

const technicalRunningTask = computed(() => {
  const currentTask = technicalSolution.value?.runningTask
  if (currentTask && isTechnicalTaskRunningStatus(currentTask.status)) return currentTask
  if (isGlobalAiTaskForCurrentTechnicalSolution.value && isGlobalAiTaskRunning.value) return globalAiRunningTask.value
  return currentTask || null
})

const technicalRunningTaskStatus = computed(() => normalizeTechnicalTaskStatus(technicalRunningTask.value))

const isTechnicalTaskWaiting = computed(() => technicalRunningTaskStatus.value === 'WAITING')

const isTechnicalTaskRunning = computed(() => technicalRunningTaskStatus.value === 'RUNNING')

const isTechnicalRunningByBackend = computed(() => isTechnicalTaskRunningStatus(technicalRunningTaskStatus.value))

const hasOtherAiTaskRunning = computed(() => isGlobalAiTaskRunning.value && !isGlobalAiTaskForCurrentTechnicalSolution.value)

const isTechnicalRewriteRunning = computed(() => {
  const task = technicalRunningTask.value
  return !!task && String(task.taskType || '').toUpperCase() === 'REWRITE_FULL' && isTechnicalTaskRunningStatus(task.status)
})

const technicalRunningTaskTypeLabel = computed(() => technicalTaskTypeLabel(technicalRunningTask.value?.taskType))

const technicalRunningTaskProgress = computed(() => Math.min(100, Math.max(0, Number(technicalRunningTask.value?.progress || 0))))

const technicalRunningTaskMessage = computed(() => safeTechnicalTaskMessage(technicalRunningTask.value?.message || technicalRunningTask.value?.errorMessage, isTechnicalTaskWaiting.value ? '任务排队中' : '任务执行中'))

const technicalRunningTaskTip = computed(() => {
  if (hasOtherAiTaskRunning.value) return '已有其他 AI 长任务正在执行，当前页面会暂停新的生成入口。'
  if (isTechnicalTaskWaiting.value) return '任务已进入队列，系统会自动开始执行，请不要重复提交。'
  if (isTechnicalTaskRunning.value) return '任务正在后台执行，页面可继续查看进度，关闭页面不会中断任务。'
  return ''
})

const technicalGenerationTimingVisible = computed(() => {
  return Number(technicalGenerationTiming.startedAt || 0) > 0
    && String(technicalGenerationTiming.projectId || '') === String(selectedProject.value?.id || '')
})

const technicalGenerationTimingActive = computed(() => {
  return technicalGenerationTimingVisible.value && isGenerationTimingActiveStatus(technicalGenerationTiming.status)
})

const isCurrentTechnicalContentTimingActive = computed(() => {
  return technicalGenerationTimingActive.value
    && String(technicalGenerationTiming.taskType || '').toUpperCase() !== 'OUTLINE_GENERATE'
})

const technicalGenerationElapsedMs = computed(() => {
  if (!technicalGenerationTimingVisible.value) return 0
  const startedAt = Number(technicalGenerationTiming.startedAt || 0)
  const finishedAt = Number(technicalGenerationTiming.finishedAt || 0)
  const endAt = finishedAt > 0 ? finishedAt : technicalGenerationClock.value
  return Math.max(0, endAt - startedAt)
})

const technicalGenerationElapsedText = computed(() => formatGenerationDuration(technicalGenerationElapsedMs.value))

const technicalGenerationTimingLabel = computed(() => technicalTaskTypeLabel(technicalGenerationTiming.taskType))

const technicalGenerationTimingStatusText = computed(() => {
  const status = String(technicalGenerationTiming.status || '').toUpperCase()
  if (isGenerationTimingActiveStatus(status)) return status === 'WAITING' ? '排队及生成实时用时' : '生成实时用时'
  if (status === 'SUCCESS' || status === 'PARTIAL') return '本次总用时'
  if (status === 'CANCELED') return '取消前用时'
  if (status === 'FAILED' || status === 'TIMEOUT') return '失败前用时'
  return '最近一次用时'
})

const isTechnicalBusy = computed(() => {
  return isCurrentTechnicalOutlineGenerating.value
    || fullGenerating.value
    || isTechnicalRunningByBackend.value
    || hasOtherAiTaskRunning.value
    || sectionGenerating.value
    || !!sectionOptimizing.value
    || technicalSectionContentSaving.value
})

const projectNoMore = computed(() => projectPager.total > 0 && projects.value.length >= projectPager.total)

const technicalGenerateButtonText = computed(() => {
  const task = technicalSolution.value?.runningTask
  if (task && isTechnicalTaskRunningStatus(task.status)) {
    return String(task.taskType || '').toUpperCase() === 'REWRITE_FULL' ? '重编中...' : '生成中...'
  }
  if (fullGenerating.value || isTechnicalRunningByBackend.value) return '生成中...'
  const timingMatches = String(technicalGenerationTiming.projectId || '') === String(selectedProject.value?.id || '')
  const taskStatus = String(technicalSolution.value?.runningTask?.status || '').toUpperCase()
  const stopped = ['CANCELED', 'CANCELLED', 'FAILED', 'TIMEOUT', 'PARTIAL'].includes(taskStatus)
    || (timingMatches && ['CANCELED', 'CANCELLED', 'FAILED', 'TIMEOUT', 'PARTIAL'].includes(String(technicalGenerationTiming.status || '').toUpperCase()))
  if (technicalFinishedLeafCount.value < technicalLeafNodes.value.length
    && (technicalFinishedLeafCount.value > 0 || stopped)) return '继续生成未完成章节'
  if (technicalFinishedLeafCount.value === technicalLeafNodes.value.length && technicalLeafNodes.value.length > 0) return '已全部生成'
  return '开始生成'
})

const technicalRequirementExtractEmptyDescription = computed(() => {
  if (technicalRequirementExtractLoading.value || technicalRequirementExtractRebuilding.value) return '结构化解析正在生成，请稍候'
  if (isCurrentTechnicalOutlineGenerating.value) return '目录生成中，评分项/需求解析将在后台自动补齐'
  if (technicalOutlines.value.length) return '结构化解析正在后台补齐，稍候会自动刷新；也可以点击“重新解析”立即生成'
  return '暂无结构化解析结果，请点击重新解析'
})

const technicalRequirementTypeCountTags = computed(() => {
  const counts = technicalRequirementExtract.value?.requirementTypeCounts || {}
  return Object.entries(counts).map(([type, count]) => ({ type, count }))
})

const technicalRequirementSummaryItems = computed(() => {
  const extract = technicalRequirementExtract.value?.extract || {}
  return [
    { key: 'technicalSummary', label: '技术摘要', value: extract.technicalSummary },
    { key: 'businessSummary', label: '商务摘要', value: extract.businessSummary },
    { key: 'serviceSummary', label: '服务摘要', value: extract.serviceSummary },
    { key: 'qualificationSummary', label: '资格摘要', value: extract.qualificationSummary },
    { key: 'riskSummary', label: '风险摘要', value: extract.riskSummary },
    { key: 'forbiddenSummary', label: '否决/禁止项', value: extract.forbiddenSummary }
  ]
})

const technicalQualityItems = computed(() => technicalQualityCheckData.value?.items || [])

const technicalQualityStatCards = computed(() => {
  const data = technicalQualityCheckData.value || {}
  return [
    { label: '章节总数', value: data.totalSections || 0, desc: '当前目录末级章节' },
    { label: '已检查', value: data.checkedSections || 0, desc: '已有质量日志章节' },
    { label: '平均分', value: data.averageScore || 0, desc: '仅统计已检查章节' },
    { label: '需重编', value: data.rewriteSections || 0, desc: '低于最低质量线' },
    { label: '需关注', value: data.attentionSections || 0, desc: '建议人工复核' },
    { label: '优秀/可用', value: `${data.excellentSections || 0}/${data.usableSections || 0}`, desc: '优秀 / 可用章节' }
  ]
})

function currentTechnicalSolutionId() {
  const id = technicalSolution.value?.id
  if (!id) ElMessage.warning('请先生成或进入技术方案')
  return id
}

function normalizeRequirementExtractPayload(data) {
  return data || { hasExtract: false, extract: null, scoreItems: [], requirementItems: [], requirementTypeCounts: {} }
}

function normalizeQualityCheckPayload(data) {
  return data || { items: [], totalSections: 0, checkedSections: 0, averageScore: 0, excellentSections: 0, usableSections: 0, attentionSections: 0, rewriteSections: 0, noQualityLogSections: 0 }
}

async function openTechnicalRequirementExtractDrawer() {
  if (!currentTechnicalSolutionId()) return
  technicalRequirementExtractVisible.value = true
  await loadTechnicalRequirementExtract()
  if (!technicalRequirementExtract.value?.hasExtract) startTechnicalRequirementExtractPolling()
}

async function loadTechnicalRequirementExtract() {
  const solutionId = currentTechnicalSolutionId()
  if (!technicalRequirementExtractVisible.value || !solutionId) return
  technicalRequirementExtractLoading.value = true
  try {
    technicalRequirementExtract.value = normalizeRequirementExtractPayload(await getRequirementExtract(solutionId))
  } finally {
    technicalRequirementExtractLoading.value = false
  }
}

function startTechnicalRequirementExtractPolling() {
  technicalRequirementExtractTimer?.stop()
  let retry = 0
  technicalRequirementExtractTimer = createSerialPoller(async () => {
    const solutionId = technicalSolution.value?.id
    if (!technicalRequirementExtractVisible.value || !solutionId) {
      technicalRequirementExtractTimer = null
      return false
    }
    retry += 1
    const data = normalizeRequirementExtractPayload(await getRequirementExtract(solutionId))
    technicalRequirementExtract.value = data
    if (data?.hasExtract || retry >= 60) {
      technicalRequirementExtractTimer = null
      return false
    }
    return true
  }, {
    interval: ({ elapsedMs }) => elapsedMs < 60000 ? 5000 : 10000,
    maxBackoff: 30000,
    onError() {
      retry += 1
      if (retry >= 60) technicalRequirementExtractTimer?.stop()
    }
  })
  technicalRequirementExtractTimer.start({ immediate: false })
}

async function onRebuildTechnicalRequirementExtract() {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId) return
  try {
    await ElMessageBox.confirm('重新解析会失效旧的评分项/需求结构化结果，并按当前采购需求、技术要求、服务要求和评分标准重新生成。是否继续？', '重新解析确认', {
      type: 'warning',
      confirmButtonText: '重新解析',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  technicalRequirementExtractRebuilding.value = true
  technicalRequirementExtractLoading.value = true
  try {
    technicalRequirementExtract.value = normalizeRequirementExtractPayload(await rebuildRequirementExtract(solutionId))
    ElMessage.success('结构化解析已更新')
  } finally {
    technicalRequirementExtractRebuilding.value = false
    technicalRequirementExtractLoading.value = false
  }
}

async function onSyncTechnicalRequirementExtractToOutline() {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId) return
  try {
    await ElMessageBox.confirm('将当前评分项/要求同步到所有末级章节的编写要求中。已生成正文不会自动改写，后续重编或单章生成会使用最新绑定。是否继续？', '同步到章节确认', {
      type: 'warning',
      confirmButtonText: '同步到章节',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  technicalRequirementOutlineSyncing.value = true
  try {
    const detail = await syncRequirementExtractToOutline(solutionId)
    technicalSolution.value = detail
    hydrateTechnicalOutlinesFromSolution(detail)
    ElMessage.success('评分项/要求已同步到目录章节')
  } finally {
    technicalRequirementOutlineSyncing.value = false
  }
}

function openTechnicalExtractSummaryDialog() {
  const extract = technicalRequirementExtract.value?.extract || {}
  Object.assign(technicalExtractSummaryForm, {
    projectName: extract.projectName || '',
    buyerName: extract.buyerName || '',
    budgetAmount: extract.budgetAmount || '',
    periodRequirement: extract.periodRequirement || '',
    bidDeadline: extract.bidDeadline || '',
    technicalSummary: extract.technicalSummary || '',
    businessSummary: extract.businessSummary || '',
    serviceSummary: extract.serviceSummary || '',
    qualificationSummary: extract.qualificationSummary || '',
    riskSummary: extract.riskSummary || '',
    forbiddenSummary: extract.forbiddenSummary || ''
  })
  technicalExtractSummaryDialogVisible.value = true
}

async function onSaveTechnicalExtractSummary() {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId) return
  technicalExtractSummarySaving.value = true
  try {
    technicalRequirementExtract.value = normalizeRequirementExtractPayload(await updateRequirementExtractSummary(solutionId, { ...technicalExtractSummaryForm }))
    technicalExtractSummaryDialogVisible.value = false
    ElMessage.success('结构化摘要已保存')
  } finally {
    technicalExtractSummarySaving.value = false
  }
}

function openTechnicalScoreItemDialog(row = null) {
  technicalScoreItemEditingId.value = row?.id || ''
  Object.assign(technicalScoreItemForm, {
    itemName: row?.itemName || '',
    scoreText: row?.scoreText || '',
    requirementText: row?.requirementText || '',
    responseStrategy: row?.responseStrategy || '',
    suggestedChapter: row?.suggestedChapter || '',
    sortNo: row?.sortNo || nextTechnicalScoreItemSortNo()
  })
  technicalScoreItemDialogVisible.value = true
}

function nextTechnicalScoreItemSortNo() {
  const items = technicalRequirementExtract.value?.scoreItems || []
  const max = items.reduce((num, item) => Math.max(num, Number(item?.sortNo || 0)), 0)
  return max + 1
}

async function onSaveTechnicalScoreItem() {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId) return
  if (!String(technicalScoreItemForm.itemName || '').trim() && !String(technicalScoreItemForm.requirementText || '').trim()) {
    ElMessage.warning('评分项名称和评分要求至少填写一项')
    return
  }
  technicalScoreItemSaving.value = true
  try {
    const payload = { ...technicalScoreItemForm }
    technicalRequirementExtract.value = normalizeRequirementExtractPayload(technicalScoreItemEditingId.value
      ? await updateRequirementScoreItem(solutionId, technicalScoreItemEditingId.value, payload)
      : await createRequirementScoreItem(solutionId, payload))
    technicalScoreItemDialogVisible.value = false
    ElMessage.success('评分项已保存')
  } finally {
    technicalScoreItemSaving.value = false
  }
}

async function onDeleteTechnicalScoreItem(row) {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId || !row?.id) return
  try {
    await ElMessageBox.confirm('删除后该评分项不会继续参与目录和章节生成，是否继续？', '删除评分项', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  technicalRequirementExtract.value = normalizeRequirementExtractPayload(await deleteRequirementScoreItem(solutionId, row.id))
  ElMessage.success('评分项已删除')
}

function openTechnicalRequirementItemDialog(row = null) {
  technicalRequirementItemEditingId.value = row?.id || ''
  Object.assign(technicalRequirementItemForm, {
    requirementType: row?.requirementType || 'TECHNICAL',
    requirementTitle: row?.requirementTitle || '',
    requirementText: row?.requirementText || '',
    mandatory: row?.mandatory === true || row?.mandatory === 1,
    riskLevel: row?.riskLevel || 'LOW',
    suggestedResponse: row?.suggestedResponse || '',
    suggestedChapter: row?.suggestedChapter || '',
    sortNo: row?.sortNo || nextTechnicalRequirementItemSortNo()
  })
  technicalRequirementItemDialogVisible.value = true
}

function nextTechnicalRequirementItemSortNo() {
  const items = technicalRequirementExtract.value?.requirementItems || []
  const max = items.reduce((num, item) => Math.max(num, Number(item?.sortNo || 0)), 0)
  return max + 1
}

async function onSaveTechnicalRequirementItem() {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId) return
  if (!String(technicalRequirementItemForm.requirementTitle || '').trim() && !String(technicalRequirementItemForm.requirementText || '').trim()) {
    ElMessage.warning('要求标题和要求内容至少填写一项')
    return
  }
  technicalRequirementItemSaving.value = true
  try {
    const payload = { ...technicalRequirementItemForm }
    technicalRequirementExtract.value = normalizeRequirementExtractPayload(technicalRequirementItemEditingId.value
      ? await updateRequirementItem(solutionId, technicalRequirementItemEditingId.value, payload)
      : await createRequirementItem(solutionId, payload))
    technicalRequirementItemDialogVisible.value = false
    ElMessage.success('要求明细已保存')
  } finally {
    technicalRequirementItemSaving.value = false
  }
}

async function onDeleteTechnicalRequirementItem(row) {
  const solutionId = currentTechnicalSolutionId()
  if (!solutionId || !row?.id) return
  try {
    await ElMessageBox.confirm('删除后该要求不会继续参与目录和章节生成，是否继续？', '删除要求明细', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  technicalRequirementExtract.value = normalizeRequirementExtractPayload(await deleteRequirementItem(solutionId, row.id))
  ElMessage.success('要求明细已删除')
}

async function openTechnicalQualityCheckDrawer() {
  if (!currentTechnicalSolutionId()) return
  technicalQualityCheckVisible.value = true
  await loadTechnicalQualityCheck()
}

async function loadTechnicalQualityCheck() {
  if (!technicalQualityCheckVisible.value || !selectedProject.value?.id) return
  technicalQualityCheckLoading.value = true
  try {
    technicalQualityCheckData.value = normalizeQualityCheckPayload(await getBidProjectTechnicalQualityCheck(selectedProject.value.id))
  } finally {
    technicalQualityCheckLoading.value = false
  }
}

async function openTechnicalWordCountDrawer() {
  if (!currentTechnicalSolutionId()) return
  technicalWordCountVisible.value = true
  await loadTechnicalWordCountStats()
}

async function loadTechnicalWordCountStats() {
  if (!technicalWordCountVisible.value || !selectedProject.value?.id) return
  technicalWordCountLoading.value = true
  try {
    const [wordRes, duplicateRes] = await Promise.all([
      getBidProjectTechnicalWordCountStats(selectedProject.value.id),
      getBidProjectTechnicalDuplicateCheck(selectedProject.value.id)
    ])
    technicalWordCountStats.value = wordRes || { items: [] }
    technicalDuplicateCheckData.value = duplicateRes || { duplicates: [] }
  } catch (e) {
    notifyRequestError(e, '加载字数检查失败')
  } finally {
    technicalWordCountLoading.value = false
  }
}

async function onCompressTechnicalDuplicates() {
  if (!selectedProject.value?.id) return
  try {
    await ElMessageBox.confirm('系统将删除跨章节重复段落，保留首次出现内容。该操作不会新增事实内容，是否继续？', '一键压缩重复内容', {
      type: 'warning',
      confirmButtonText: '开始压缩',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  technicalDuplicateCompressing.value = true
  try {
    technicalSolution.value = await compressBidProjectTechnicalDuplicateSections(selectedProject.value.id)
    hydrateTechnicalOutlinesFromSolution(technicalSolution.value)
    ElMessage.success('重复内容已压缩')
    await loadTechnicalWordCountStats()
  } catch (e) {
    notifyRequestError(e, '压缩重复内容失败')
  } finally {
    technicalDuplicateCompressing.value = false
  }
}

async function openTechnicalReviewDrawer() {
  if (!currentTechnicalSolutionId()) return
  technicalReviewVisible.value = true
  technicalReviewResult.value = null
  technicalReviewLoading.value = true
  try {
    technicalConsistencyPackage.value = await getBidProjectTechnicalConsistencyPackage(selectedProject.value.id)
  } catch (e) {
    notifyRequestError(e, '加载全文统一口径失败')
  } finally {
    technicalReviewLoading.value = false
  }
}

async function runTechnicalAiReviewNow() {
  if (!selectedProject.value?.id) return
  technicalReviewLoading.value = true
  try {
    technicalReviewResult.value = await reviewBidProjectTechnicalByAi(selectedProject.value.id)
    ElMessage.success('AI二次审稿完成')
  } catch (e) {
    notifyRequestError(e, 'AI二次审稿失败')
  } finally {
    technicalReviewLoading.value = false
  }
}

function safePercent(value) {
  const n = Number(value || 0)
  return Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0))
}

function qualityLevelTagType(level, score) {
  const n = Number(score || 0)
  if (String(level || '').includes('重写') || n < 72) return 'danger'
  if (String(level || '').includes('关注') || n < 82) return 'warning'
  if (String(level || '').includes('优秀') || n >= 92) return 'success'
  return 'primary'
}

function qualityProgressStatus(score) {
  const n = Number(score || 0)
  if (n < 72) return 'exception'
  if (n < 82) return 'warning'
  if (n >= 92) return 'success'
  return ''
}

function issueSeverityTagType(value) {
  const v = String(value || '').toUpperCase()
  if (v === 'HIGH') return 'danger'
  if (v === 'MEDIUM') return 'warning'
  if (v === 'LOW') return 'info'
  return 'success'
}

function qualityRowClassName({ row }) {
  if (!row?.hasQualityLog) return 'quality-row-missing'
  if (row.recommendRewrite) return 'quality-row-rewrite'
  if (row.recommendReview) return 'quality-row-review'
  return ''
}

function wordStatusTagType(status) {
  if (status === '字数正常') return 'success'
  if (status === '略超字数' || status === '明显偏短') return 'warning'
  if (status === '明显超字数') return 'danger'
  return 'info'
}

function requirementTypeLabel(type) {
  const map = {
    TECHNICAL: '技术',
    BUSINESS: '商务',
    SERVICE: '服务',
    QUALIFICATION: '资格',
    DELIVERY: '交付',
    ACCEPTANCE: '验收',
    RISK: '风险',
    OTHER: '其他'
  }
  return map[type] || type || '其他'
}

function requirementTypeTagType(type) {
  const map = {
    TECHNICAL: 'primary',
    BUSINESS: 'success',
    SERVICE: 'warning',
    QUALIFICATION: 'info',
    DELIVERY: 'success',
    ACCEPTANCE: 'primary',
    RISK: 'danger',
    OTHER: 'info'
  }
  return map[type] || 'info'
}

onMounted(async () => {
  document.addEventListener('visibilitychange', handleBidProjectVisibilityChange)
  restoreTechnicalGenerationTiming()
  technicalGenerationClock.value = Date.now()
  technicalGenerationClockTimer = window.setInterval(() => {
    technicalGenerationClock.value = Date.now()
  }, 1000)
  if (bodyEntryProjectId) {
    await loadBodyEntry()
    void Promise.allSettled([loadGlobalAiRunningTask(), loadAiModels()])
  } else {
    await loadGlobalAiRunningTask()
    await loadAiModels()
    await loadProjects(route.query.projectId)
  }
  startPolling()
  startGlobalAiTaskPolling()
  restoreTechnicalOutlinePending()
  restoreTechnicalTaskPending()
})

async function loadBodyEntry() {
  bodyEntryState.value = 'loading'
  try {
    // selectProject synchronously sets the current project and clears old state before
    // its first await. Start detail retrieval immediately, without waiting for workflow.
    const projectReady = selectProject(bodyEntryProjectId, false)
    const [, solution] = await Promise.all([projectReady, loadTechnicalSolution()])
    if (String(selectedProject.value?.id || '') !== String(bodyEntryProjectId)) return
    if (solution) {
      hydrateTechnicalSolutionForm()
      activeDoc.value = 'TECHNICAL_SOLUTION'
    } else {
      // First entry with no existing solution still needs the initialization endpoint.
      await openDocumentByType('TECHNICAL_SOLUTION')
    }
    bodyEntryState.value = activeDoc.value === 'TECHNICAL_SOLUTION' && technicalGeneratedView.value ? 'ready' : 'error'
  } catch (_) {
    bodyEntryState.value = 'error'
  }
}

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleBidProjectVisibilityChange)
  if (technicalGenerationClockTimer) window.clearInterval(technicalGenerationClockTimer)
  technicalGenerationClockTimer = null
  clearTimeout(timer.value)
  clearTimeout(enterpriseKeywordTimer.value)
  poller.value?.stop()
  technicalOutlinePoller.value?.stop()
  technicalTaskPoller.value?.stop()
  globalAiTaskPoller?.stop()
  technicalRequirementExtractTimer?.stop()
})

function handleBidProjectVisibilityChange() {
  if (document.hidden) return
  globalAiTaskPoller?.trigger()
  poller.value?.trigger()
  technicalOutlinePoller.value?.trigger()
  technicalTaskPoller.value?.trigger()
  technicalRequirementExtractTimer?.trigger()
}

function startGlobalAiTaskPolling() {
  globalAiTaskPoller?.stop()
  globalAiTaskPoller = createSerialPoller(() => loadGlobalAiRunningTask(), {
    interval: GLOBAL_AI_TASK_POLL_INTERVAL_MS,
    immediate: false
  })
  globalAiTaskPoller.start()
}

async function loadGlobalAiRunningTask(options = {}) {
  const force = Boolean(options?.force)
  const now = Date.now()
  if (!force && globalAiRunningTaskPromise) return globalAiRunningTaskPromise
  if (!force && now - lastGlobalAiRunningTaskAt < GLOBAL_AI_TASK_MIN_INTERVAL_MS) {
    return globalAiRunningTask.value
  }

  globalAiRunningTaskPromise = (async () => {
    try {
      const task = await getCurrentUserRunningAiTask()
      globalAiRunningTask.value = task
      return task
    } catch (e) {
      globalAiRunningTask.value = null
      return null
    } finally {
      lastGlobalAiRunningTaskAt = Date.now()
      globalAiRunningTaskPromise = null
    }
  })()

  return globalAiRunningTaskPromise
}

function technicalDisplayStatus(project) {
  const projectId = String(project?.id || '')
  const selectedId = String(selectedProject.value?.id || '')
  const pendingOutlineId = String(technicalOutlinePendingProjectId.value || '')

  // 目录生成是异步任务，项目列表接口的 technicalStatus 可能仍是 WAIT_CREATE。
  // 左侧项目卡片和文档标签必须优先使用当前页面运行态，避免中间区域已显示“生成目录中”，左侧仍显示“待制作”。
  if (projectId && pendingOutlineId && projectId === pendingOutlineId) {
    return 'OUTLINE_GENERATING'
  }

  if (projectId && selectedId && projectId === selectedId) {
    const state = String(technicalWorkflowState.value || '').toUpperCase()
    if (state === 'CONTENT_GENERATING') return 'GENERATING'
    if (state === 'WORD_COUNT_READY') return 'WORD_COUNT_READY'
    if (['OUTLINE_GENERATING', 'OUTLINE_READY', 'PARTIAL', 'DONE', 'FAILED', 'TIMEOUT'].includes(state)) return state
    if (isCurrentTechnicalOutlineGenerating.value) return 'OUTLINE_GENERATING'
    if (technicalOutlines.value.length) {
      const allDone = technicalLeafNodes.value.length > 0 && technicalLeafNodes.value.every(isTechnicalLeafDone)
      return allDone ? 'DONE' : 'OUTLINE_READY'
    }
  }

  return String(project?.technicalStatus || 'WAIT_CREATE').toUpperCase()
}

function patchSelectedProjectTechnicalStatus(status) {
  const value = String(status || '').toUpperCase()
  const id = String(selectedProject.value?.id || '')
  if (!id || !value) return

  selectedProject.value = { ...selectedProject.value, technicalStatus: value }
  if (workflow.value?.project && String(workflow.value.project.id || '') === id) {
    workflow.value = {
      ...workflow.value,
      project: { ...workflow.value.project, technicalStatus: value }
    }
  }
  const index = projects.value.findIndex((item) => String(item.id || '') === id)
  if (index >= 0) {
    projects.value.splice(index, 1, { ...projects.value[index], technicalStatus: value })
  }
}

function buildWorkflowDocuments() {
  const base = Array.isArray(workflow.value?.documents) && workflow.value.documents.length
    ? workflow.value.documents
    : defaultDocuments(selectedProject.value)

  return base.map((item) => {
    if (item?.type !== 'TECHNICAL_SOLUTION') return item
    const status = technicalDisplayStatus(selectedProject.value)
    return {
      ...item,
      status,
      statusLabel: statusLabel('TECHNICAL_SOLUTION', status),
      statusType: statusType(status)
    }
  })
}

function defaultDocuments(project) {
  const parseStatus = String(project?.parseStatus || 'WAIT_PARSE').toUpperCase()
  return [
    doc('PARSE_REPORT', '解析报告', '招标解读', parseStatus, true),
    doc('BID_DOCUMENT', '投标文件', '商务标', project?.bidDocStatus || 'WAIT_PARSE', true),
    doc('TECHNICAL_SOLUTION', '技术方案', '方案', technicalDisplayStatus(project), true)
  ]
}

function doc(type, title, tag, status, enabled) {
  return {
    type,
    title,
    tag,
    status,
    enabled,
    statusLabel: statusLabel(type, status),
    statusType: statusType(status)
  }
}

function statusLabel(type, status) {
  const value = String(status || '').toUpperCase()
  if (type === 'PARSE_REPORT') {
    if (value === 'SUCCESS') return '解析成功'
    if (value === 'PARSING' || value === 'EXTRACTING') return '解析中'
    if (value === 'FAILED') return '解析失败'
    return '待解析'
  }
  if (value === 'DONE' || value === 'CONTENT_READY') return '已完成'
  if (value === 'OUTLINE_GENERATING') return '目录生成中'
  if (value === 'OUTLINE_READY') return '目录已生成'
  if (value === 'WORD_COUNT_READY' || value === 'WORD_COUNT_SET') return '篇幅已设置'
  if (value === 'CONTENT_GENERATING' || value === 'GENERATING') return '方案生成中'
  if (value === 'FILLING') return '制作中'
  if (value === 'PARTIAL' || value === 'CONTENT_PARTIAL') return '部分完成'
  if (value === 'TIMEOUT') return '已超时'
  if (value === 'FAILED') return '失败'
  if (value === 'WAIT_CREATE' || value === 'INFO_READY') return '待制作'
  if (value === 'WAIT_PARSE') return '待解析'
  return '待制作'
}

function statusType(status) {
  const value = String(status || '').toUpperCase()
  if (value === 'SUCCESS' || value === 'DONE' || value === 'CONTENT_READY') return 'success'
  if (['PARSING', 'EXTRACTING', 'FILLING', 'GENERATING', 'OUTLINE_GENERATING', 'CONTENT_GENERATING'].includes(value)) return 'warning'
  if (value === 'FAILED' || value === 'TIMEOUT') return 'danger'
  if (value === 'WAIT_CREATE' || value === 'INFO_READY' || value === 'OUTLINE_READY' || value === 'WORD_COUNT_READY' || value === 'WORD_COUNT_SET') return 'primary'
  return 'info'
}

function statusDotClass(project) {
  const value = String(project?.parseStatus || '').toUpperCase()
  if (value === 'SUCCESS') return 'success'
  if (value === 'PARSING' || value === 'EXTRACTING') return 'warning'
  if (value === 'FAILED') return 'danger'
  return ''
}

function projectStatusSummary(project) {
  if (!project) return '解析：待解析｜技术：待制作'
  return `解析：${statusLabel('PARSE_REPORT', project.parseStatus)}｜技术：${statusLabel('TECHNICAL_SOLUTION', technicalDisplayStatus(project))}`
}

function onKeywordInput() {
  clearTimeout(timer.value)
  timer.value = setTimeout(() => {
    projectPager.page = 1
    projects.value = []
    loadProjects()
  }, 300)
}

async function loadProjects(selectId, options = {}) {
  const append = Boolean(options.append)
  if ((append && projectNoMore.value) || projectLoading.value || projectAppendLoading.value) return

  const pageToLoad = append ? projectPager.page + 1 : 1
  if (append) {
    projectAppendLoading.value = true
  } else {
    projectLoading.value = true
  }

  try {
    const res = await pageBidProjects({
      current: pageToLoad,
      size: projectPager.size,
      pageNum: pageToLoad,
      pageSize: projectPager.size,
      keyword: keyword.value?.trim() || undefined
    })
    const records = res?.records || []
    projectPager.page = pageToLoad
    projectPager.total = Number(res?.total || 0)

    if (append) {
      const exists = new Set(projects.value.map((item) => String(item.id)))
      projects.value = projects.value.concat(records.filter((item) => item?.id && !exists.has(String(item.id))))
      return
    }

    projects.value = records

    // 首次进入 AI标书页面时不自动选中第一个项目，也不自动展开左侧项目文件下拉。
    // 只有以下两种情况才选中项目：
    // 1. 新建/上传/刷新等业务动作明确传入 selectId；
    // 2. 用户原本已经选中的项目仍在当前列表中。
    const explicitSelectId = selectId ? String(selectId) : ''
    const currentSelectedId = selectedProject.value?.id ? String(selectedProject.value.id) : ''
    const currentStillExists = currentSelectedId
      ? projects.value.some((item) => String(item.id) === currentSelectedId)
      : false
    const id = explicitSelectId || (currentStillExists ? currentSelectedId : '')

    if (id) {
      await selectProject(id, false)
    } else {
      selectedProject.value = null
      expandedProjectId.value = ''
      workflow.value = null
      activeDoc.value = ''
      resetTechnicalWorkspace()
    }
  } finally {
    if (append) {
      projectAppendLoading.value = false
    } else {
      projectLoading.value = false
    }
  }
}

function onProjectListScroll() {
  const el = projectListScrollbar.value?.wrapRef
  if (!el || projectLoading.value || projectAppendLoading.value || projectNoMore.value) return
  const remain = el.scrollHeight - el.scrollTop - el.clientHeight
  if (remain <= 80) {
    loadProjects(null, { append: true })
  }
}

async function selectProject(id, resetDoc = true) {
  if (!id) return
  const selectionVersion = ++projectSelectionVersion
  const oldProjectId = selectedProject.value?.id
  const projectChanged = String(oldProjectId || '') !== String(id || '')
  if (projectChanged) {
    resetTechnicalWorkspace()
    workflow.value = null
    selectedProject.value = projects.value.find((item) => String(item.id) === String(id)) || { id }
  }

  const loadedWorkflow = await getBidProjectWorkflow(id)
  if (selectionVersion !== projectSelectionVersion) return
  workflow.value = loadedWorkflow
  selectedProject.value = workflow.value?.project || projects.value.find((item) => String(item.id) === String(id)) || null
  technicalForm.modelConfigId = selectedProject.value?.modelConfigId
    || (aiModels.value.find(item => item.defaultFlag) || aiModels.value[0])?.id
    || ''
  expandedProjectId.value = selectedProject.value?.id ? String(selectedProject.value.id) : ''
  if (String(technicalOutlinePendingProjectId.value || '') === String(id)) {
    technicalGeneratingOutline.value = true
  }
  if (resetDoc) activeDoc.value = ''
  const index = projects.value.findIndex((item) => String(item.id) === String(id))
  if (index >= 0 && selectedProject.value) {
    projects.value.splice(index, 1, { ...projects.value[index], ...selectedProject.value })
  }
  autoFillTechnicalRequirementAfterParse(false)
}

function isProjectExpanded(project) {
  return String(selectedProject.value?.id || '') === String(project?.id || '')
    && String(expandedProjectId.value || '') === String(project?.id || '')
}

async function toggleProjectFold(project) {
  if (!project?.id) return
  const projectId = String(project.id)

  // 当前项目：只控制展开/收起，不重新加载，不影响右侧正在编辑/生成的页面。
  if (String(selectedProject.value?.id || '') === projectId) {
    expandedProjectId.value = String(expandedProjectId.value || '') === projectId ? '' : projectId
    return
  }

  // 其他项目：先选中并展开。
  await selectProject(project.id, true)
  expandedProjectId.value = projectId
}

async function refreshWorkflow(options = {}) {
  const projectId = selectedProject.value?.id
  if (!projectId) return null
  const normalizedProjectId = String(projectId)
  const force = Boolean(options?.force)
  if (!force && workflowRefreshPromise && workflowRefreshProjectId === normalizedProjectId) {
    return workflowRefreshPromise
  }

  workflowRefreshProjectId = normalizedProjectId
  workflowRefreshPromise = (async () => {
    await selectProject(projectId, false)
    autoFillTechnicalRequirementAfterParse(false)
    return workflow.value
  })()

  try {
    return await workflowRefreshPromise
  } finally {
    if (workflowRefreshProjectId === normalizedProjectId) {
      workflowRefreshProjectId = ''
      workflowRefreshPromise = null
    }
  }
}

function defaultTenderAnalysisKnowledgeIds() {
  const ids = []
  ids.push(...normalizeKnowledgeIds(tenderAnalysisKnowledgeIds.value || []))
  ids.push(...normalizeKnowledgeIds(selectedProject.value?.knowledgeIdList || []))
  ids.push(...normalizeKnowledgeIds(selectedProject.value?.knowledgeIds || ''))
  ids.push(...normalizeKnowledgeIds(fullGenerateForm.knowledgeIds || []))
  ids.push(...normalizeKnowledgeIds(technicalForm.knowledgeIds || []))
  return uniqueIds(ids)
}

async function openTenderAnalysisDialog() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择一个 AI标书项目')
    return
  }
  tenderAnalysisDialog.visible = true
  tenderAnalysis.value = null
  tenderAnalysisKnowledgeIds.value = defaultTenderAnalysisKnowledgeIds()
  try {
    const result = await getBidProjectTenderAnalysis(selectedProject.value.id)
    if (result) tenderAnalysis.value = result
  } catch (e) {
    // 历史项目没有分析结果时不打断弹窗，用户可直接点击开始分析。
  }
}

async function runProjectTenderAnalysis() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择一个 AI标书项目')
    return
  }
  const knowledgeBaseIds = normalizeKnowledgeIds(tenderAnalysisKnowledgeIds.value || [])
  if (!knowledgeBaseIds.length) {
    ElMessage.warning('请先选择包含招标文件或招标资料的知识库')
    return
  }
  tenderAnalysisDialog.loading = true
  try {
    tenderAnalysis.value = await analyzeBidProjectTender(selectedProject.value.id, {
      knowledgeBaseIds,
      topK: 8
    })
    ElMessage.success('招标文件分析已生成并保存到当前项目，请人工核对后使用')
    await refreshWorkflow()
    if (activeDoc.value === 'BID_DOCUMENT') {
      await loadBidDocumentDetail()
    }
  } finally {
    tenderAnalysisDialog.loading = false
  }
}

async function openCreateProject() {
  resetUploadFile()
  if (!aiModels.value.length) {
    await loadAiModels()
  }
  technicalForm.modelConfigId = (aiModels.value.find(item => item.defaultFlag) || aiModels.value[0])?.id || ''
  createDialog.enterpriseId = null
  createDialog.ownerUserId = null
  createDialog.visible = true
  if (isPlatformUser.value) {
    await loadCreateEnterprises()
  }
  nextTick(() => {
    uploadRef.value?.clearFiles?.()
  })
}

async function loadCreateEnterprises(keyword = '') {
  if (!isPlatformUser.value) {
    enterpriseOptions.value = []
    return
  }
  enterpriseLoading.value = true
  try {
    const res = await pageEnterprises({
      current: 1,
      size: 20,
      pageNum: 1,
      pageSize: 20,
      status: 1,
      keyword: keyword || undefined
    })
    enterpriseOptions.value = res?.records || []
  } finally {
    enterpriseLoading.value = false
  }
}

function remoteSearchCreateEnterprises(keyword = '') {
  if (!isPlatformUser.value) return
  clearTimeout(enterpriseKeywordTimer.value)
  enterpriseKeywordTimer.value = setTimeout(() => loadCreateEnterprises(keyword), 300)
}

function onCreateEnterpriseVisibleChange(visible) {
  if (visible && isPlatformUser.value && enterpriseOptions.value.length === 0) {
    loadCreateEnterprises()
  }
}

async function onCreateEnterpriseChange(value) {
  createDialog.ownerUserId = null
  ownerUserOptions.value = []
  if (!value) return
  const res = await pageUsers({ pageNum: 1, pageSize: 50, enterpriseId: value, status: 1 })
  ownerUserOptions.value = res?.records || []
}

function closeCreateDialog() {
  createDialog.visible = false
  resetUploadFile()
}

function resetUploadFile() {
  uploadFiles.value = []
  uploadRef.value?.clearFiles?.()
}

function validateTenderUploadFile(file) {
  const name = String(file?.name || '').toLowerCase()
  if (!name.endsWith('.doc') && !name.endsWith('.docx')) {
    ElMessage.warning('仅支持上传 .doc、.docx 招标文件，不支持 PDF')
    return false
  }
  if (file.size > 50 * 1024 * 1024) {
    ElMessage.warning('招标文件不能超过 50MB')
    return false
  }
  return true
}

function onTenderFileChange(file, fileList) {
  if (!validateTenderUploadFile(file.raw || file)) {
    uploadFiles.value = fileList.filter(item => item.uid !== file.uid).slice(-1)
    return
  }
  // 只保留最后一次选择的文件，避免同一个文件重复显示、重复提交。
  uploadFiles.value = fileList.slice(-1)
}

function onTenderFileExceed(files) {
  // Element Plus limit=1 时再次选择文件会触发 exceed。
  // 这里按产品习惯处理为：新文件替换旧文件，而不是追加第二个文件。
  const file = files?.[0]
  if (!file || !validateTenderUploadFile(file)) return
  uploadRef.value?.clearFiles?.()
  file.uid = genFileId()
  uploadRef.value?.handleStart?.(file)
}

function onTenderFileRemove(file, fileList) {
  uploadFiles.value = fileList.slice(-1)
}

async function uploadTenderOnly() {
  const file = uploadFiles.value[0]?.raw
  if (!file) {
    ElMessage.warning('请先选择招标文件')
    return
  }
  if (!validateTenderUploadFile(file)) return
  if (!aiModels.value.length) {
    await loadAiModels()
  }
  const modelConfigId = technicalForm.modelConfigId
    || (aiModels.value.find(item => item.defaultFlag) || aiModels.value[0])?.id
  if (!modelConfigId) {
    ElMessage.warning('当前没有可用的生成模型，请先联系管理员配置模型')
    return
  }
  createDialog.loading = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('modelConfigId', modelConfigId)
    if (isPlatformUser.value) {
      if (!createDialog.enterpriseId) {
        ElMessage.warning('请选择所属企业')
        return
      }
      if (!createDialog.ownerUserId) {
        ElMessage.warning('请选择项目负责人')
        return
      }
      formData.append('enterpriseId', createDialog.enterpriseId)
      formData.append('ownerUserId', createDialog.ownerUserId)
    }
    const res = await uploadTenderProject(formData)
    ElMessage.success('项目已创建，请点击解析报告中的“开始读标”进行解析')
    createDialog.visible = false
    resetUploadFile()
    await loadProjects(res?.project?.id)
    activeDoc.value = ''
  } finally {
    createDialog.loading = false
  }
}

function triggerTechnicalTenderUpload() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  technicalTenderInputRef.value?.click?.()
}

async function onTechnicalTenderFileChange(event) {
  const file = event?.target?.files?.[0]
  if (event?.target) {
    event.target.value = ''
  }
  if (!file) return
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }

  if (!validateTenderUploadFile(file)) return

  const projectId = selectedProject.value.id
  technicalTenderUploading.value = true
  try {
    clearTechnicalOutlinePending(projectId)
    clearTechnicalTaskPending(projectId)
    globalAiRunningTask.value = null
    resetTechnicalWorkspace()
    patchSelectedProjectTechnicalStatus('WAIT_PARSE')

    const formData = new FormData()
    formData.append('file', file)
    const res = await uploadTenderToExistingProject(projectId, formData)
    workflow.value = res
    selectedProject.value = res?.project || selectedProject.value
    resetTechnicalWorkspace()
    patchSelectedProjectTechnicalStatus('WAIT_PARSE')
    ElMessage.success('招标文件已上传，旧技术标、商务标、审稿结果和生成任务已清理，请重新开始解析')
    await loadProjects(selectedProject.value.id)
    activeDoc.value = 'TECHNICAL_SOLUTION'
  } finally {
    technicalTenderUploading.value = false
  }
}

async function startReadTenderForSelected() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  ElMessage.warning('请进入技术方案，选择AI等级后在“智能读取”区域点击开始解析')
  await openDocumentByType('TECHNICAL_SOLUTION')
}

async function startReadTenderFromTechnical() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  if (!hasTenderFile.value) {
    ElMessage.warning('当前项目未上传招标文件，请先上传招标文件')
    return
  }
  const selectedAiLevel = normalizeAiLevel(technicalForm.aiLevel) || normalizeAiLevel(technicalSolution.value?.aiLevel)
  if (!selectedAiLevel) {
    ElMessage.warning('请先选择AI等级，再开始解析')
    return
  }
  if (!technicalForm.modelConfigId) {
    ElMessage.warning('当前项目未锁定AI模型，请返回AI标书重新创建项目')
    return
  }
  const currentDoc = activeDoc.value || 'TECHNICAL_SOLUTION'
  readTenderLoading.value = true
  try {
    workflow.value = await startReadTenderProject(selectedProject.value.id, { aiLevel: selectedAiLevel, modelConfigId: technicalForm.modelConfigId })
    selectedProject.value = workflow.value?.project || selectedProject.value
    const status = String(workflow.value?.parseTask?.status || selectedProject.value?.parseStatus || '').toUpperCase()
    if (['WAITING', 'PARSING', 'EXTRACTING'].includes(status)) {
      ElMessage.info(workflow.value?.parseTask?.message || '读标解析任务已在排队或执行中')
    } else {
      ElMessage.success('已开始解析')
    }
    await loadProjects(selectedProject.value.id)
    activeDoc.value = currentDoc
    autoFillTechnicalRequirementAfterParse(false)
  } finally {
    readTenderLoading.value = false
  }
}

async function autoFillProjectBasicInfo() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  if (!isParseSuccess.value) {
    ElMessage.warning('请先完成解析报告')
    return
  }

  try {
    await ElMessageBox.confirm(
      '系统将从解析结果中识别项目信息，并只补充当前为空的字段；已手工填写的内容不会被覆盖。是否继续？',
      '自动回填项目信息',
      {
        confirmButtonText: '开始回填',
        cancelButtonText: '取消',
        type: 'info'
      }
    )
  } catch (e) {
    return
  }

  autoFillLoading.value = true
  try {
    workflow.value = await autoFillBidProjectBasicInfo(selectedProject.value.id)
    selectedProject.value = workflow.value?.project || selectedProject.value
    const index = projects.value.findIndex((item) => String(item.id) === String(selectedProject.value?.id))
    if (index >= 0 && selectedProject.value) {
      projects.value.splice(index, 1, { ...projects.value[index], ...selectedProject.value })
    }
    hydrateTechnicalSolutionForm()
    ElMessage.success('已根据解析结果回填项目信息')
  } finally {
    autoFillLoading.value = false
  }
}

async function openDocument(doc) {
  if (!selectedProject.value?.id) return
  const projectId = String(selectedProject.value.id)

  // 解析是技术方案生成和投标文件填充的共同前置步骤：
  // 1. 解析报告：可以随时打开，解析中显示进度，解析成功显示报告；
  // 2. 投标文件：必须等读标成功后才能进入商务标智能填充；
  // 3. 技术方案：允许先进入查看和维护已有内容，但生成目录前必须完成解析。
  const parseStatus = String(selectedProject.value?.parseStatus || workflow.value?.project?.parseStatus || '').toUpperCase()
  const parseDone = parseStatus === 'SUCCESS'
  const parseRunning = ['PARSING', 'EXTRACTING'].includes(parseStatus)

  if (doc.type === 'BID_DOCUMENT' && !parseDone) {
    ElMessage.warning(parseRunning ? '招标文件正在解析中，请解析完成后再进入投标文件' : '请先完成招标文件解析，再进入投标文件')
    activeDoc.value = 'PARSE_REPORT'
    return
  }

  if (doc.type === 'BID_DOCUMENT') {
    const loadedWorkflow = await enterBidDocument(projectId)
    if (String(selectedProject.value?.id || '') !== projectId) return
    workflow.value = loadedWorkflow
    selectedProject.value = workflow.value.project
    await loadBidDocumentDetail()
  }
  if (doc.type === 'TECHNICAL_SOLUTION') {
    const loadedWorkflow = await enterTechnicalSolution(projectId)
    if (String(selectedProject.value?.id || '') !== projectId) return
    workflow.value = loadedWorkflow
    selectedProject.value = workflow.value.project
    await loadTechnicalSolution()
    if (String(selectedProject.value?.id || '') !== projectId) return
    hydrateTechnicalSolutionForm()
  }
  if (String(selectedProject.value?.id || '') === projectId) activeDoc.value = doc.type
}

async function openDocumentByType(type) {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先新建或选择一个项目')
    return
  }
  const doc = workflowDocuments.value.find((item) => item.type === type)
  if (doc) await openDocument(doc)
}

async function confirmDeleteProject(project) {
  if (!project?.id) return
  try {
    await ElMessageBox.confirm(
      `确认删除项目“${project.projectName || '未命名项目'}”吗？删除后该项目将从列表中移除。`,
      '删除确认',
      {
        confirmButtonText: '删除',
        cancelButtonText: '取消',
        type: 'warning',
        confirmButtonClass: 'el-button--danger'
      }
    )
  } catch (e) {
    return
  }
  await deleteBidProject(project.id)
  ElMessage.success('项目已删除')
  if (String(selectedProject.value?.id || '') === String(project.id)) {
    selectedProject.value = null
    expandedProjectId.value = ''
    workflow.value = null
    activeDoc.value = ''
    resetTechnicalWorkspace()
  }
  await loadProjects()
}

async function loadBidDocumentDetail() {
  if (!selectedProject.value?.id) return
  bidDocumentLoading.value = true
  try {
    bidDocumentDetail.value = await getBidDocument(selectedProject.value.id)
    bidDocumentDraft.value = bidDocumentDetail.value?.finalContent || bidDocumentDetail.value?.content || ''
    hydrateBidDocumentReviewForm()
  } finally {
    bidDocumentLoading.value = false
  }
}

async function refreshBidDocument() {
  await refreshWorkflow()
  await loadBidDocumentDetail()
}

async function openCompanyMaterialSelector() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  if (!selectedProject.value.enterpriseId) {
    if (isPlatformUser.value) {
      await openEnterpriseBindDialog()
    } else {
      ElMessage.warning('当前项目未设置所属企业，请联系平台管理员补充项目所属企业')
    }
    return
  }
  companyMaterialDialog.visible = true
  companyMaterialDialog.loading = true
  companyMaterialDialog.selectedId = selectedProject.value.companyMaterialId || null
  try {
    companyMaterialOptions.value = await listBidProjectCompanyMaterialOptions(selectedProject.value.id)
  } finally {
    companyMaterialDialog.loading = false
  }
}

async function openEnterpriseBindDialog() {
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  if (!isPlatformUser.value) {
    ElMessage.warning('只有平台管理员可以设置项目所属企业')
    return
  }
  enterpriseBindDialog.enterpriseId = selectedProject.value.enterpriseId || null
  enterpriseBindDialog.visible = true
  await loadCreateEnterprises()
}

async function confirmEnterpriseBind() {
  if (!selectedProject.value?.id || !enterpriseBindDialog.enterpriseId) {
    ElMessage.warning('请选择所属企业')
    return
  }
  enterpriseBindDialog.saving = true
  try {
    await setBidProjectEnterprise(selectedProject.value.id, enterpriseBindDialog.enterpriseId)
    enterpriseBindDialog.visible = false
    await selectProject(selectedProject.value.id, false)
    await loadProjects(selectedProject.value.id)
    ElMessage.success('项目所属企业设置成功，现在可以选择企业资料档案')
  } finally {
    enterpriseBindDialog.saving = false
  }
}

async function confirmCompanyMaterialBind() {
  if (!selectedProject.value?.id || !companyMaterialDialog.selectedId) return
  companyMaterialDialog.saving = true
  try {
    workflow.value = await bindBidProjectCompanyMaterial(selectedProject.value.id, {
      companyMaterialId: companyMaterialDialog.selectedId
    })
    selectedProject.value = workflow.value?.project || selectedProject.value
    companyMaterialDialog.visible = false
    await loadProjects(selectedProject.value.id)
    await loadBidDocumentDetail()
    ElMessage.success('已关联企业资料档案')
  } finally {
    companyMaterialDialog.saving = false
  }
}

async function unbindSelectedCompanyMaterial() {
  if (!selectedProject.value?.id) return
  try {
    await ElMessageBox.confirm('确认解除当前项目关联的企业资料档案吗？解除后投标文件和技术方案生成将不再引用该资料。', '解除关联', {
      confirmButtonText: '解除',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch (e) {
    return
  }
  workflow.value = await unbindBidProjectCompanyMaterial(selectedProject.value.id)
  selectedProject.value = workflow.value?.project || selectedProject.value
  await loadProjects(selectedProject.value.id)
  ElMessage.success('已解除关联')
}

async function smartFillBidDocument() {
  if (!isParseSuccess.value) {
    ElMessage.warning('请先完成招标文件解析')
    return
  }
  if (!hasCompanyMaterial.value) {
    ElMessage.warning('请先关联企业资料档案后再进行投标文件智能填空')
    return
  }
  bidDocumentFilling.value = true
  try {
    bidDocumentDetail.value = await fillBidDocument(selectedProject.value.id)
    bidDocumentDraft.value = bidDocumentDetail.value?.content || ''
    hydrateBidDocumentReviewForm()
    await refreshWorkflow()
    ElMessage.success('投标文件智能填空完成')
  } finally {
    bidDocumentFilling.value = false
  }
}

async function saveBidDocumentDraft() {
  if (!selectedProject.value?.id) return
  if (!bidDocumentDraft.value.trim()) {
    ElMessage.warning('投标文件内容不能为空')
    return
  }
  bidDocumentSaving.value = true
  try {
    bidDocumentDetail.value = await saveBidDocument(selectedProject.value.id, { content: bidDocumentDraft.value })
    hydrateBidDocumentReviewForm()
    await refreshWorkflow()
    ElMessage.success('投标文件内容已保存')
  } finally {
    bidDocumentSaving.value = false
  }
}

function hydrateBidDocumentReviewForm() {
  bidDocumentReviewForm.reviewStatus = bidDocumentDetail.value?.reviewStatus || 'PENDING'
  bidDocumentReviewForm.reviewOpinion = bidDocumentDetail.value?.reviewOpinion || ''
}

function bidDocumentReviewStatusText(status) {
  const map = {
    PENDING: '待确认',
    CONFIRMED: '已确认',
    NEED_MODIFY: '需修改',
    MODIFIED: '已修改',
    DISCARDED: '已废弃'
  }
  return map[String(status || 'PENDING').toUpperCase()] || '待确认'
}

async function saveBidDocumentReview() {
  if (!selectedProject.value?.id) return
  if (!bidDocumentDraft.value.trim()) {
    ElMessage.warning('请先生成或填写投标文件内容')
    return
  }
  bidDocumentReviewSaving.value = true
  try {
    bidDocumentDetail.value = await reviewBidDocument(selectedProject.value.id, {
      reviewStatus: bidDocumentReviewForm.reviewStatus,
      reviewOpinion: bidDocumentReviewForm.reviewOpinion,
      finalContent: bidDocumentDraft.value
    })
    hydrateBidDocumentReviewForm()
    await refreshWorkflow()
    ElMessage.success('客户确认状态已保存')
  } finally {
    bidDocumentReviewSaving.value = false
  }
}

function sanitizeDownloadFileName(fileName, fallbackName) {
  const normalized = String(fileName || fallbackName || '投标文件')
    .trim()
    .replace(/[\/:*?"<>|]/g, '_')
  return normalized || String(fallbackName || '投标文件')
}

async function downloadGeneratedBidDocument(file, fallbackName) {
  if (!file?.id) {
    ElMessage.warning('文件已生成，但未返回文件ID，请到下载中心查看')
    return false
  }

  const blob = await downloadFileResource(file.id)
  if (!(blob instanceof Blob)) {
    throw new Error('下载文件数据异常，请到下载中心重试')
  }

  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = sanitizeDownloadFileName(file.originalName, fallbackName)
  link.style.display = 'none'

  try {
    document.body.appendChild(link)
    link.click()
  } finally {
    document.body.removeChild(link)
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000)
  }
  return true
}

async function performBidDocumentWordExport() {
  if (!selectedProject.value?.id) return
  const file = await exportBidDocumentWord(selectedProject.value.id, {
    styleCode: 'BID_OFFICIAL'
  })

  await refreshWorkflow()
  const downloaded = await downloadGeneratedBidDocument(
    file,
    `${selectedProject.value.projectName || '投标文件'}-投标文件.docx`
  )

  if (downloaded) {
    ElMessage.success('完整投标文件 Word 导出成功，已开始下载')
  }
}

async function continueBidDocumentWordExport() {
  if (bidDocumentValidationBlockers.value.length) return
  bidDocumentValidationVisible.value = false
  bidDocumentExporting.value = true
  try {
    await performBidDocumentWordExport()
  } finally {
    bidDocumentExporting.value = false
  }
}

async function exportBidDocumentWordFile() {
  if (!selectedProject.value?.id) return
  if (!bidDocumentDraft.value.trim()) {
    ElMessage.warning('请先执行智能填空，确认当前招标文件的投标结构')
    return
  }

  bidDocumentExporting.value = true
  try {
    bidDocumentDetail.value = await saveBidDocument(selectedProject.value.id, {
      content: bidDocumentDraft.value
    })

    const validation = await validateBidDocument(selectedProject.value.id)
    bidDocumentValidationResult.value = validation || { passed: false, blockerCount: 1, warningCount: 0, issues: [] }

    if (Number(validation?.blockerCount || 0) > 0) {
      bidDocumentValidationVisible.value = true
      return
    }
    if (Number(validation?.warningCount || 0) > 0) {
      bidDocumentValidationVisible.value = true
      return
    }

    await performBidDocumentWordExport()
  } finally {
    bidDocumentExporting.value = false
  }
}

async function exportBidDocumentMarkdownFile() {
  if (!selectedProject.value?.id) return
  if (!bidDocumentDraft.value.trim()) {
    ElMessage.warning('请先生成或填写投标文件内容')
    return
  }

  bidDocumentExporting.value = true
  try {
    bidDocumentDetail.value = await saveBidDocument(selectedProject.value.id, {
      content: bidDocumentDraft.value
    })

    const file = await exportBidDocumentMarkdown(selectedProject.value.id)

    await refreshWorkflow()
    const downloaded = await downloadGeneratedBidDocument(
      file,
      `${selectedProject.value.projectName || '投标文件'}-投标文件.md`
    )

    if (downloaded) {
      ElMessage.success('Markdown 导出成功，已开始下载')
    }
  } finally {
    bidDocumentExporting.value = false
  }
}

function materialTypeLabel(type) {
  const map = {
    COMPANY_PROFILE: '企业信息',
    QUALIFICATION: '资质证书',
    PERSON_CERT: '人员证书',
    CASE: '企业业绩',
    HONOR: '荣誉奖项',
    AFTER_SALE: '服务承诺',
    TEAM: '项目成员',
    OTHER: '其他资料'
  }
  return map[String(type || '').toUpperCase()] || '其他资料'
}

async function loadTechnicalSolution(options = {}) {
  const projectId = selectedProject.value?.id
  if (!projectId) return null
  const normalizedProjectId = String(projectId)
  const force = Boolean(options?.force)
  if (!force && technicalSolutionRequestPromise && technicalSolutionRequestProjectId === normalizedProjectId) {
    return technicalSolutionRequestPromise
  }

  technicalSolutionRequestProjectId = normalizedProjectId
  technicalSolutionRequestPromise = (async () => {
    try {
      const solution = await getBidProjectTechnicalSolution(projectId)
      if (String(selectedProject.value?.id || '') !== normalizedProjectId) return solution
      technicalSolution.value = solution
      technicalSolutionLoadErrorCount.value = 0
      hydrateTechnicalOutlinesFromSolution(technicalSolution.value)
      syncTechnicalGenerationStateFromSolution(solution, projectId)
      syncTechnicalOverallRequirement()
      return solution
    } catch (e) {
      if (Number(e?.code ?? e?.response?.data?.code) === 500001) {
        if (String(technicalOutlinePendingProjectId.value || '') === normalizedProjectId) {
          clearTechnicalOutlinePending(projectId)
        }
        if (String(technicalTaskPending.projectId || '') === normalizedProjectId) {
          finishTechnicalGenerationTiming({ projectId, status: 'FAILED' })
          clearTechnicalTaskPending(projectId)
          setTechnicalFullGenerating(projectId, false)
        }
        if (String(selectedProject.value?.id || '') === normalizedProjectId) {
          selectedProject.value = null
          technicalSolution.value = null
          technicalOutlines.value = []
        }
        return null
      }
      // 查询超时/网络抖动时保留旧目录和旧任务状态，不清空页面。
      // 清空会造成“切换页面后生成状态没了”的错觉。
      technicalSolutionLoadErrorCount.value += 1
      if (!technicalSolution.value && !technicalOutlines.value.length) {
        technicalSolution.value = null
        technicalOutlines.value = []
      }
      return null
    } finally {
      if (technicalSolutionRequestProjectId === normalizedProjectId) {
        technicalSolutionRequestProjectId = ''
        technicalSolutionRequestPromise = null
      }
    }
  })()

  return technicalSolutionRequestPromise
}

function hydrateTechnicalOutlinesFromSolution(solution) {
  const outlines = getTechnicalOutlinesFromSolution(solution)
  const nextOutlines = outlines.map(mapSolutionOutlineNode)
  syncTechnicalOutlineTree(nextOutlines)
  if (technicalOutlines.value.length) {
    // 已经有目录时，直接进入“生成目录并设置篇幅”阶段；如果已有正文，则进入“生成正文并导出”阶段。
    const leaves = flattenTechnicalLeaves(technicalOutlines.value)
    const hasContent = leaves.some(isTechnicalLeafDone)
    technicalStep.value = Math.max(technicalStep.value, hasContent ? 5 : 4)
    syncSelectedTechnicalLeaf()
    if (!selectedTechnicalLeaf.value && hasContent) selectFirstGeneratedTechnicalLeaf()
  } else {
    selectedTechnicalLeaf.value = null
    technicalSectionContentEditMode.value = false
    technicalSectionContentDraft.value = ''
  }
  syncTechnicalOverallRequirement()
}

function mapSolutionOutlineNode(node) {
  return {
    ...node,
    id: node.id,
    title: node.title,
    wordCount: Number(node.targetWordCount || node.wordCount || 0),
    targetWordCount: Number(node.targetWordCount || node.wordCount || 0),
    actualWordCount: Number(node.actualWordCount || node.section?.actualWordCount || 0),
    contentStatus: node.contentStatus || node.section?.generateStatus,
    writingDirection: node.writingDirection || node.section?.writingDirection || '',
    writingRequirement: node.writingRequirement || node.section?.writingRequirement || '',
    writingStyle: node.writingStyle || node.section?.writingStyle || 'GENERAL',
    chartLevel: node.chartLevel || node.section?.chartLevel || 'NONE',
    tableLevel: node.tableLevel || node.section?.tableLevel || 'NONE',
    imageLevel: node.imageLevel || node.section?.imageLevel || 'NONE',
    knowledgeIds: node.knowledgeIds || node.section?.knowledgeIds || '',
    fileResourceIds: node.fileResourceIds || '',
    section: node.section || null,
    children: (node.children || []).map(mapSolutionOutlineNode)
  }
}

function syncTechnicalOutlineTree(nextOutlines) {
  const normalized = Array.isArray(nextOutlines) ? nextOutlines : []
  if (!normalized.length) {
    if (technicalOutlines.value.length) technicalOutlines.value = []
    return
  }
  if (!technicalOutlines.value.length) {
    technicalOutlines.value = normalized
    return
  }
  const currentSignature = technicalOutlineTreeSignature(technicalOutlines.value)
  const nextSignature = technicalOutlineTreeSignature(normalized)
  if (currentSignature === nextSignature) return
  reconcileTechnicalOutlineArray(technicalOutlines.value, normalized)
}

function technicalOutlineTreeSignature(nodes = []) {
  const parts = []
  const walk = (items = []) => {
    items.forEach((node) => {
      const content = getTechnicalLeafContent(node) || ''
      parts.push([
        normalizeId(node?.id),
        String(node?.title || ''),
        String(node?.headingType || ''),
        Number(node?.targetWordCount || node?.wordCount || 0),
        Number(node?.actualWordCount || node?.section?.actualWordCount || 0),
        String(node?.contentStatus || ''),
        String(node?.section?.generateStatus || ''),
        String(node?.section?.updatedAt || node?.section?.updateTime || node?.updatedAt || node?.updateTime || ''),
        contentSignature(content),
        Array.isArray(node?.children) ? node.children.length : 0
      ].join('¦'))
      walk(node?.children || [])
    })
  }
  walk(nodes)
  return parts.join('§')
}

function reconcileTechnicalOutlineArray(targetArray, sourceArray) {
  const targetById = new Map()
  ;(targetArray || []).forEach((node) => {
    const key = normalizeId(node?.id)
    if (key) targetById.set(key, node)
  })
  const nextArray = (sourceArray || []).map((sourceNode) => {
    const key = normalizeId(sourceNode?.id)
    const targetNode = key ? targetById.get(key) : null
    if (!targetNode) return sourceNode
    reconcileTechnicalOutlineNode(targetNode, sourceNode)
    return targetNode
  })
  targetArray.splice(0, targetArray.length, ...nextArray)
}

function reconcileTechnicalOutlineNode(targetNode, sourceNode) {
  Object.keys(targetNode || {}).forEach((key) => {
    if (key !== 'children' && !Object.prototype.hasOwnProperty.call(sourceNode, key)) {
      delete targetNode[key]
    }
  })
  Object.keys(sourceNode || {}).forEach((key) => {
    if (key === 'children') return
    targetNode[key] = sourceNode[key]
  })
  const sourceChildren = Array.isArray(sourceNode?.children) ? sourceNode.children : []
  if (!Array.isArray(targetNode.children)) targetNode.children = []
  reconcileTechnicalOutlineArray(targetNode.children, sourceChildren)
}

function normalizeAiLevel(value) {
  const text = String(value || '').trim().toUpperCase()
  if (text === 'PREMIUM') return 'FLAGSHIP'
  if (['BASIC', 'STANDARD', 'FLAGSHIP'].includes(text)) return text
  return ''
}

function requireSelectedTechnicalAiLevel() {
  if (!technicalForm.aiLevel && !technicalSolution.value?.aiLevel) {
    ElMessage.warning('请先选择AI等级')
    return false
  }
  return true
}

function hydrateTechnicalSolutionForm() {
  const projectName = selectedProject.value?.projectName || '技术方案'
  const solution = technicalSolution.value || {}
  const requirement = solution.requirement || {}
  technicalForm.solutionName = solution.solutionName || (projectName.includes('技术方案') ? projectName : `${projectName}技术方案`)
  technicalForm.solutionType = solution.solutionType || technicalForm.solutionType
  technicalForm.solutionSubType = solution.solutionSubType || technicalForm.solutionSubType
  technicalForm.aiLevel = normalizeAiLevel(solution.aiLevel) || technicalForm.aiLevel || 'BASIC'
  technicalForm.modelConfigId = solution.modelConfigId || selectedProject.value?.modelConfigId || technicalForm.modelConfigId || (aiModels.value.find(item => item.defaultFlag) || aiModels.value[0])?.id || ''
  technicalForm.outlineWritingDirection = solution.overallWritingRequirement || technicalForm.outlineWritingDirection
  technicalForm.purchaseRequirement = requirement.purchaseRequirement || technicalForm.purchaseRequirement
  technicalForm.scoreRequirement = requirement.scoreRequirement || requirement.technicalScoreItems || technicalForm.scoreRequirement
  technicalForm.outlineRequirement = requirement.outlineRequirement || technicalForm.outlineRequirement || ''
  extractTechnicalRequirement(false, false)
  technicalStep.value = technicalOutlines.value.length ? 4 : (technicalForm.purchaseRequirement ? 3 : (technicalForm.aiLevel ? 2 : 1))
}

function extractTechnicalRequirement(showMessage = true, force = true) {
  const task = workflow.value?.parseTask || {}
  const report = parseReportText.value || ''
  const purchase = task.purchaseRequirement || task.technicalRequirement || task.serviceRequirement || ''
  const score = task.scoreRequirement || task.technicalScoreItems || ''

  // 手动点击“从解析报告重新提取”时强制覆盖；
  // 自动解析完成回填时只补空字段，避免覆盖用户已经手工调整过的内容。
  if (force || !String(technicalForm.purchaseRequirement || '').trim()) {
    technicalForm.purchaseRequirement = purchase || report || technicalForm.purchaseRequirement
  }
  if (force || !String(technicalForm.scoreRequirement || '').trim()) {
    technicalForm.scoreRequirement = score || technicalForm.scoreRequirement
  }

  if (showMessage) {
    if (technicalForm.purchaseRequirement) ElMessage.success('已从解析报告提取采购需求')
    else ElMessage.warning('暂无可提取的解析结果，可先手工填写采购需求')
  }
}

function autoFillTechnicalRequirementAfterParse(showMessage = true) {
  if (activeDoc.value !== 'TECHNICAL_SOLUTION') return
  if (!isParseSuccess.value || !selectedProject.value?.id) return

  const key = [
    selectedProject.value.id,
    selectedProject.value.parseTime || workflow.value?.parseTask?.updateTime || workflow.value?.parseTask?.completeTime || 'SUCCESS'
  ].join(':')

  const beforePurchase = String(technicalForm.purchaseRequirement || '').trim()
  const beforeScore = String(technicalForm.scoreRequirement || '').trim()
  extractTechnicalRequirement(false, false)
  const afterPurchase = String(technicalForm.purchaseRequirement || '').trim()
  const afterScore = String(technicalForm.scoreRequirement || '').trim()

  if (afterPurchase || afterScore) {
    technicalStep.value = Math.max(technicalStep.value, 3)
  }

  const changed = beforePurchase !== afterPurchase || beforeScore !== afterScore
  if (showMessage && changed && lastAutoExtractParseKey.value !== key) {
    lastAutoExtractParseKey.value = key
    ElMessage.success('解析完成，已自动带入采购需求和评分标准')
  }
}

async function generateTechnicalOutline() {
  if (technicalGeneratingOutline.value || isCurrentTechnicalOutlineGenerating.value) {
    ElMessage.warning('目录正在生成中，请勿重复提交')
    return
  }

  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }

  if (!isParseSuccess.value) {
    const message = isParseRunning.value
      ? '招标文件正在解析中，请解析完成后再生成目录'
      : '生成目录前必须先完成招标文件解析'
    ElMessage.warning(message)
    activeDoc.value = 'PARSE_REPORT'
    return
  }

  if (!requireSelectedTechnicalAiLevel()) return
  if (!technicalForm.modelConfigId) {
    ElMessage.warning('当前项目未锁定AI模型，请返回AI标书重新创建项目')
    return
  }

  await loadGlobalAiRunningTask()
  if (hasOtherAiTaskRunning.value) {
    ElMessage.warning('已有其他AI生成任务正在执行，请等待完成后再操作')
    return
  }

  if (!technicalForm.solutionName?.trim()) {
    ElMessage.warning('请先填写方案名称')
    return
  }

  if (!technicalForm.purchaseRequirement?.trim()) {
    ElMessage.warning('请先填写采购需求，或先完成解析报告后重新提取')
    return
  }

  const projectId = selectedProject.value.id
  const selectedOutlineKnowledgeIds = collectTechnicalFullGenerateKnowledgeIds()
  const regenerateOutline = technicalOutlines.value.length > 0 || getTechnicalOutlinesFromSolution(technicalSolution.value).length > 0

  if (regenerateOutline) {
    try {
      await ElMessageBox.confirm('当前技术方案已经生成目录，重新生成会在新目录生成成功后覆盖旧目录及旧章节正文，是否继续？', '重新生成目录确认', {
        type: 'warning',
        confirmButtonText: '重新生成',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
  }

  technicalGeneratingOutline.value = true
  beginTechnicalGenerationTiming(projectId, 'OUTLINE_GENERATE')
  markTechnicalOutlinePending(projectId)
  patchSelectedProjectTechnicalStatus('OUTLINE_GENERATING')

  // 点击生成目录后，立即切换到“生成目录并设置篇幅”步骤，并在右侧显示生成中状态，避免用户误以为页面卡住。
  technicalStep.value = Math.max(technicalStep.value, 4)

  let outlineRequestAccepted = false

  try {
    technicalForm.knowledgeIds = selectedOutlineKnowledgeIds

    const res = await generateBidProjectTechnicalOutline(projectId, {
      solutionName: technicalForm.solutionName,
      solutionType: technicalForm.solutionType,
      solutionSubType: technicalForm.solutionSubType,
      aiLevel: normalizeAiLevel(technicalForm.aiLevel) || normalizeAiLevel(technicalSolution.value?.aiLevel),
      modelConfigId: technicalForm.modelConfigId,
      writingStyle: 'GENERAL',
      outlineWritingDirection: technicalForm.outlineWritingDirection,
      purchaseRequirement: technicalForm.purchaseRequirement,
      scoreRequirement: technicalForm.scoreRequirement,
      outlineMode: technicalForm.outlineMode,
      outlineRequirement: technicalForm.outlineRequirement,
      knowledgeIds: stringifyKnowledgeIds(selectedOutlineKnowledgeIds),
      targetTotalWordCount: Number(technicalForm.targetTotalWordCount || 0) > 0 ? Number(technicalForm.targetTotalWordCount) : null,
      leafMinWordCount: null,
      leafMaxWordCount: null,
      regenerate: regenerateOutline
    })

    outlineRequestAccepted = true

    // 如果用户在生成期间切换了项目，不要把返回结果写到别的项目页面。
    if (String(selectedProject.value?.id || '') === String(projectId)) {
      technicalSolution.value = res
      hydrateTechnicalOutlinesFromSolution(res)

      // 有些接口返回的是保存成功后的方案摘要，目录树可能需要再查一次详情才能拿到。
      if (!technicalOutlines.value.length) {
        await loadTechnicalSolution()
      }

      if (technicalOutlines.value.length) {
        technicalStep.value = 4
        const needWordPreset = technicalOutlinesNeedWordPreset(technicalOutlines.value)
        wordPresetNextAction.value = null

        finishTechnicalGenerationTiming({ projectId, taskType: 'OUTLINE_GENERATE', status: 'SUCCESS' })
        clearTechnicalOutlinePending(projectId)
        const elapsedText = technicalGenerationElapsedText.value
        if (needWordPreset) {
          resetWordPresetSelection()
          wordPresetVisible.value = true
          ElMessage.success(`技术方案目录已生成，本次用时 ${elapsedText}，请继续设置篇幅`)
        } else {
          wordPresetVisible.value = false
          ElMessage.success(`长篇技术方案目录已生成，本次用时 ${elapsedText}，系统已按目标总字数分配章节篇幅`)
        }
      } else {
        ElMessage.warning('目录生成请求已提交，系统将继续自动检测生成结果')
      }

      await refreshWorkflow()
    }

    // 不管当前是否还停留在技术方案页，都启动一次结果检测；目录已在本次响应中返回时不重复弹出成功提示。
    await checkTechnicalOutlineReady(projectId, technicalOutlines.value.length > 0)
  } catch (e) {
    finishTechnicalGenerationTiming({ projectId, taskType: 'OUTLINE_GENERATE', status: 'FAILED' })
    clearTechnicalOutlinePending(projectId)
    technicalGeneratingOutline.value = false
    await refreshWorkflow()
    return
  } finally {
    if (outlineRequestAccepted && !technicalOutlines.value.length && technicalOutlinePendingProjectId.value) {
      // 后端可能已经在继续处理，前端不强行结束生成态，交给轮询恢复。
      startTechnicalOutlinePolling(technicalOutlinePendingProjectId.value, true)
    } else {
      technicalGeneratingOutline.value = false
    }
  }
}

function normalizeId(id) {
  const text = String(id ?? '').trim()
  if (!text || text === 'null' || text === 'undefined' || text === 'NaN') return ''
  return text
}

function uniqueIds(ids = []) {
  return [...new Set((Array.isArray(ids) ? ids : []).map((id) => normalizeId(id)).filter(Boolean))]
}

function normalizeKnowledgeIds(ids = []) {
  return Array.isArray(ids) ? uniqueIds(ids) : parseKnowledgeIds(ids)
}

function parseKnowledgeIds(value) {
  if (Array.isArray(value)) return uniqueIds(value)
  if (value === null || value === undefined || value === '') return []
  if (typeof value === 'number') return Number.isFinite(value) ? [String(value)] : []
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return []
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return uniqueIds(parsed)
    } catch (e) {}
    return uniqueIds(text.replace(/[\[\]"']/g, '').split(/[,，;；\s]+/))
  }
  return []
}

function stringifyKnowledgeIds(ids = []) {
  return normalizeKnowledgeIds(ids).join(',')
}

function buildSelectedKnowledgeBases(ids = []) {
  const idList = normalizeKnowledgeIds(ids)
  const map = new Map()
  selectedKnowledgeBaseCache.value.forEach((item) => map.set(normalizeId(item.id), item))
  knowledgeBaseList.value.forEach((item) => map.set(normalizeId(item.id), item))
  return idList.map((id) => map.get(normalizeId(id)) || { id, kbName: `知识库#${id}` }).filter(Boolean)
}

function collectTechnicalFullGenerateKnowledgeIds() {
  const ids = []

  // AI标书项目本身可以绑定知识库，重编全文时要默认带出来。
  ids.push(...normalizeKnowledgeIds(technicalForm.knowledgeIds || []))
  ids.push(...normalizeKnowledgeIds(fullGenerateForm.knowledgeIds || []))
  ids.push(...normalizeKnowledgeIds(selectedProject.value?.knowledgeIdList || []))
  ids.push(...normalizeKnowledgeIds(selectedProject.value?.knowledgeIds || ''))
  ids.push(...normalizeKnowledgeIds(tenderAnalysisKnowledgeIds.value || []))
  ids.push(...normalizeKnowledgeIds(workflow.value?.knowledgeIds || ''))
  ids.push(...normalizeKnowledgeIds(workflow.value?.knowledgeIdList || []))

  // 技术方案本质上复用内部生成引擎，历史章节上可能已经保存过知识库选择。
  const walk = (nodes = []) => {
    nodes.forEach((node) => {
      ids.push(...normalizeKnowledgeIds(node.knowledgeIds || ''))
      ids.push(...normalizeKnowledgeIds(node.section?.knowledgeIds || ''))
      if (node.children?.length) walk(node.children)
    })
  }
  walk(technicalOutlines.value || [])
  walk(technicalSolution.value?.outlines || [])

  return uniqueIds(ids)
}

function getCurrentKnowledgeIdsByTarget(target = knowledgeSelectorTarget.value) {
  if (target === 'section') return parseKnowledgeIds(sectionForm.knowledgeIds)
  if (target === 'tenderAnalysis') return normalizeKnowledgeIds(tenderAnalysisKnowledgeIds.value || [])
  return normalizeKnowledgeIds(fullGenerateForm.knowledgeIds)
}

function setCurrentKnowledgeIdsByTarget(ids = [], target = knowledgeSelectorTarget.value) {
  const normalized = normalizeKnowledgeIds(ids)
  if (target === 'section') {
    sectionForm.knowledgeIds = stringifyKnowledgeIds(normalized)
  } else if (target === 'tenderAnalysis') {
    tenderAnalysisKnowledgeIds.value = normalized
  } else {
    fullGenerateForm.knowledgeIds = normalized
  }
}

function goKnowledgeBasePage() {
  knowledgeSelectorVisible.value = false
  router.push('/knowledge/bases')
}

async function openKnowledgeSelector(target = 'full') {
  knowledgeSelectorTarget.value = target
  tempSelectedKnowledgeIds.value = getCurrentKnowledgeIdsByTarget(target)
  knowledgeSelectorVisible.value = true
  await loadKnowledgeBases()
}

async function loadKnowledgeBases() {
  knowledgeLoading.value = true
  try {
    const list = await listKnowledgeBases({
      pageNum: 1,
      pageSize: 20,
      keyword: knowledgeKeyword.value?.trim() || undefined,
      status: 1
    })
    knowledgeBaseList.value = Array.isArray(list) ? list : []
  } finally {
    knowledgeLoading.value = false
  }
}

function confirmKnowledgeSelection() {
  setCurrentKnowledgeIdsByTarget(tempSelectedKnowledgeIds.value, knowledgeSelectorTarget.value)
  const selectedIds = uniqueIds(tempSelectedKnowledgeIds.value || [])
  const cacheMap = new Map()
  selectedKnowledgeBaseCache.value.forEach((item) => cacheMap.set(normalizeId(item.id), item))
  knowledgeBaseList.value.forEach((item) => {
    const itemId = normalizeId(item.id)
    if (selectedIds.includes(itemId)) cacheMap.set(itemId, item)
  })
  selectedKnowledgeBaseCache.value = [...cacheMap.values()]
  knowledgeSelectorVisible.value = false
}

function removeSelectedKnowledgeBase(id, target = 'full') {
  const removeId = normalizeId(id)
  const next = getCurrentKnowledgeIdsByTarget(target).filter((item) => normalizeId(item) !== removeId)
  setCurrentKnowledgeIdsByTarget(next, target)
}

function openWordPresetDialog(nextAction = null) {
  if (!technicalOutlines.value.length) {
    ElMessage.warning('请先生成目录')
    return
  }
  resetWordPresetSelection()
  wordPresetNextAction.value = nextAction
  wordPresetVisible.value = true
}

function technicalNeedsWordPreset() {
  return technicalLeafNodes.value.length > 0 && technicalLeafNodes.value.some((node) => Number(node?.wordCount || node?.targetWordCount || 0) <= 0)
}

function technicalNeedsWordPresetForAction(action) {
  const normalized = String(action || '').toUpperCase()
  const nodes = normalized === 'RETRY_FAILED' ? technicalRetryableLeafNodes.value : technicalLeafNodes.value
  return nodes.length > 0 && nodes.some((node) => Number(node?.wordCount || node?.targetWordCount || 0) <= 0)
}

function resetWordPresetSelection() {
  wordPreset.mode = ''
  wordPreset.wordCount = null
}

function setWordPreset(mode, wordCount) {
  wordPreset.mode = mode
  wordPreset.wordCount = wordCount
}

function buildSectionWordPresetAction(nodeId) {
  return nodeId ? `SECTION:${nodeId}` : null
}

function isSectionWordPresetAction(action) {
  return String(action || '').startsWith('SECTION:')
}

function parseSectionWordPresetAction(action) {
  return String(action || '').replace(/^SECTION:/, '')
}

async function applyTechnicalWordPreset() {
  if (!selectedProject.value?.id) return
  if (!wordPresetSelectionValid.value) {
    ElMessage.warning('请先选择章节字数')
    return
  }
  if (!technicalOutlines.value.length) {
    ElMessage.warning('请先生成目录')
    return
  }
  wordPresetSaving.value = true
  try {
    technicalSolution.value = await applyBidProjectTechnicalWordPreset(selectedProject.value.id, {
      mode: wordPreset.mode,
      wordCount: wordPreset.wordCount
    })
    hydrateTechnicalOutlinesFromSolution(technicalSolution.value)
    technicalStep.value = 4
    wordPresetVisible.value = false
    const nextAction = wordPresetNextAction.value
    wordPresetNextAction.value = null
    await refreshWorkflow()
    if (nextAction) {
      if (isSectionWordPresetAction(nextAction)) {
        const sectionId = parseSectionWordPresetAction(nextAction)
        const latest = findTechnicalOutlineNodeById(technicalOutlines.value, sectionId)
        if (latest) {
          ElMessage.success('篇幅已设置，请确认本段生成设置')
          openTechnicalSectionDialog(latest)
        } else {
          ElMessage.success('篇幅已设置，可以开始生成正文')
        }
        return
      }
      ElMessage.success('篇幅已设置，请确认生成设置')
      openTechnicalFullGenerateDialog(nextAction)
    } else {
      ElMessage.success('篇幅已设置，可以开始生成正文')
    }
  } finally {
    wordPresetSaving.value = false
  }
}

function handleFullGenerateBlindChange(enabled) {
  if (enabled) {
    if (!String(fullGenerateForm.blindBidRequirement || '').trim()) {
      fullGenerateForm.blindBidRequirement = DEFAULT_BLIND_BID_REQUIREMENT
    }
  } else {
    fullGenerateForm.blindBidRequirement = ''
  }
}

function resetFullGenerateBlindSetting() {
  fullGenerateForm.blindBidEnabled = false
  fullGenerateForm.blindBidRequirement = ''
}

function openTechnicalFullGenerateDialog(action = 'GENERATE') {
  if (!requireSelectedTechnicalAiLevel()) return
  const normalizedAction = String(action || '').toUpperCase()
  const isRewrite = normalizedAction === 'REWRITE'
  const isRetryFailed = normalizedAction === 'RETRY_FAILED'
  const allowed = isRetryFailed ? canRetryTechnicalFailedSections.value : (isRewrite ? canRewriteTechnicalAll.value : canGenerateTechnicalContent.value)
  if (!allowed) {
    if (!technicalOutlines.value.length) ElMessage.warning('请先生成目录')
    else if (hasOtherAiTaskRunning.value) ElMessage.warning('已有其他AI生成任务正在执行，请等待完成后再操作')
    else if (isTechnicalBusy.value) ElMessage.warning('技术方案正在生成中，完成后再操作')
    else if (isRetryFailed) ElMessage.warning('当前没有失败或未完成章节需要重试')
    else if (isRewrite) ElMessage.warning('暂无可重编的章节')
    return
  }
  // 目标字数为空表示“AI 灵活生成”，不再阻止全文或失败章节生成。
  fullGenerateAction.value = action
  resetFullGenerateBlindSetting()
  fullGenerateForm.illustrationMode = technicalSolution.value?.pageBudget?.illustrationMode || 'TEXT'
  fullGenerateForm.writingStyle = technicalSolution.value?.writingStyle || fullGenerateForm.writingStyle || 'GENERAL'
  fullGenerateForm.contentDepth = fullGenerateForm.contentDepth || 'STANDARD'
  fullGenerateForm.knowledgeIds = collectTechnicalFullGenerateKnowledgeIds()
  fullGenerateSettingVisible.value = true
}

async function confirmTechnicalFullGenerate() {
  fullGenerateSettingVisible.value = false
  const action = String(fullGenerateAction.value || 'GENERATE').toUpperCase()
  await startTechnicalFullGenerate(action === 'REWRITE', true, { retryFailedOnly: action === 'RETRY_FAILED' })
}

function fullGeneratePreferenceText() {
  const lines = []
  const depth = String(fullGenerateForm.contentDepth || 'STANDARD').toUpperCase()
  if (depth === 'BRIEF') lines.push('内容深度：简洁版，表达聚焦、避免冗长铺陈，但关键响应点不能缺失。')
  else if (depth === 'DETAILED') lines.push('内容深度：详细版，充分展开实施路径、方法步骤、保障措施、交付成果和风险控制。')
  else lines.push('内容深度：标准版，兼顾专业性、可读性和落地性。')
  if (fullGenerateForm.blindBidEnabled) {
    lines.push('暗标要求：全文不得出现投标单位名称、人员姓名、具体企业标识、联系方式等可能暴露身份的信息。')
    if (String(fullGenerateForm.blindBidRequirement || '').trim()) {
      lines.push(`暗标补充要求：${String(fullGenerateForm.blindBidRequirement || '').trim()}`)
    }
  }
  return lines.filter(Boolean).join('\n')
}

function mergePreferenceIntoRequirement(oldText, preferenceText) {
  const marker = '【本次全文生成偏好】'
  const original = String(oldText || '').split(marker)[0].trim()
  if (!preferenceText) return original
  return `${original ? original + '\n\n' : ''}${marker}\n${preferenceText}`
}

async function applyTechnicalFullGeneratePreferences() {
  const preferenceText = fullGeneratePreferenceText()
  if (!preferenceText || !technicalLeafNodes.value.length) return
  const leaves = technicalLeafNodes.value.filter((node) => node?.id)
  for (const node of leaves) {
    const nextRequirement = mergePreferenceIntoRequirement(node.writingRequirement || node.section?.writingRequirement || '', preferenceText)
    await updateBidProjectTechnicalWritingConfig(selectedProject.value?.id, node.id, {
      title: node.title,
      targetWordCount: Number(node.targetWordCount || node.wordCount || node.section?.targetWordCount || 0),
      writingDirection: node.writingDirection || '',
      writingRequirement: nextRequirement,
      writingStyle: fullGenerateForm.writingStyle || node.writingStyle || 'GENERAL'
    })
  }
  await loadTechnicalSolution()
}

async function startTechnicalFullGenerate(rewrite = false, skipConfirm = false, options = {}) {
  if (!requireSelectedTechnicalAiLevel()) return
  await loadGlobalAiRunningTask()
  if (hasOtherAiTaskRunning.value) {
    ElMessage.warning('已有其他AI生成任务正在执行，请等待完成后再操作')
    return
  }
  if (!selectedProject.value?.id) {
    ElMessage.warning('请先选择项目')
    return
  }
  if (!technicalOutlines.value.length) {
    ElMessage.warning('请先生成目录')
    return
  }
  if (rewrite && !skipConfirm) {
    try {
      await ElMessageBox.confirm('系统会先自动保存当前技术方案版本，再基于当前目录重编全文。新内容生成成功后会覆盖当前章节正文，失败时可从历史版本恢复。是否开始？', '确认重编全文', { type: 'warning', confirmButtonText: '开始重编', cancelButtonText: '取消' })
    } catch (e) {
      return
    }
  }

  const projectId = selectedProject.value.id
  const timingTaskType = options?.retryFailedOnly ? 'RETRY_FAILED' : (rewrite ? 'REWRITE_FULL' : 'GENERATE_FULL')
  beginTechnicalGenerationTiming(projectId, timingTaskType)
  setTechnicalFullGenerating(projectId, true)
  technicalStep.value = 5
  try {
    await applyTechnicalFullGeneratePreferences()
    const selectedKnowledgeIds = normalizeKnowledgeIds(fullGenerateForm.knowledgeIds)
    const payload = {
      writingStyle: fullGenerateForm.writingStyle || 'GENERAL',
      generationProfile: fullGenerateForm.generationProfile || 'STANDARD',
      illustrationMode: fullGenerateForm.illustrationMode || 'TEXT',
      useKnowledge: selectedKnowledgeIds.length > 0,
      knowledgeIds: stringifyKnowledgeIds(selectedKnowledgeIds),
      anonymous: !!fullGenerateForm.blindBidEnabled,
      anonymousRequirement: fullGenerateForm.blindBidRequirement || '',
    }
    const task = options?.retryFailedOnly
      ? await retryBidProjectTechnicalFailedSections(selectedProject.value.id, payload)
      : (rewrite
        ? await rewriteBidProjectTechnicalFull(selectedProject.value.id, payload)
        : await generateBidProjectTechnicalFull(selectedProject.value.id, payload))

    if (task?.id) {
      globalAiRunningTask.value = task
      syncTechnicalGenerationTimingFromTask(task, projectId)
      markTechnicalTaskPending(projectId, task.id, task)
      pollTechnicalGenerationTask(projectId, task.id, false)
    }
    await refreshWorkflow()
    await loadTechnicalSolution()
  } catch (e) {
    finishTechnicalGenerationTiming({ projectId, taskType: timingTaskType, status: 'FAILED' })
    setTechnicalFullGenerating(projectId, false)
  }
}

function markTechnicalTaskPending(projectId, taskId, task = null) {
  if (!projectId || !taskId) return
  const normalizedProjectId = String(projectId)
  const normalizedTaskId = String(taskId)
  const sameTask = technicalTaskPending.projectId === normalizedProjectId && technicalTaskPending.taskId === normalizedTaskId
  technicalTaskPending.projectId = normalizedProjectId
  technicalTaskPending.taskId = normalizedTaskId
  technicalTaskPollErrorCount.value = 0
  technicalTaskPollTick.value = 0
  technicalTaskLastFinishedNodes.value = -1
  technicalTaskLastDetailRefreshAt = 0
  setTechnicalFullGenerating(normalizedProjectId, true)
  if (task) syncTechnicalGenerationTimingFromTask(task, normalizedProjectId)
  ensureTechnicalGenerationTiming(normalizedProjectId, task?.taskType || technicalGenerationTiming.taskType || 'GENERATE_FULL', {
    taskId: normalizedTaskId,
    startedAt: parseGenerationTimestamp(task?.startTime || task?.createTime)
  })
  localStorage.setItem(TECH_TASK_PENDING_KEY, JSON.stringify({
    projectId: normalizedProjectId,
    taskId: normalizedTaskId,
    taskType: task?.taskType || technicalGenerationTiming.taskType || 'GENERATE_FULL',
    startedAt: Number(technicalGenerationTiming.startedAt || Date.now())
  }))
  if (!sameTask || !technicalTaskPoller.value?.active) startTechnicalTaskPolling(normalizedProjectId, normalizedTaskId)
}

function clearTechnicalTaskPending(projectId, taskId) {
  const sameProject = String(technicalTaskPending.projectId || '') === String(projectId || '')
  const sameTask = !taskId || String(technicalTaskPending.taskId || '') === String(taskId || '')
  if (!sameProject || !sameTask) return
  if (sameProject && sameTask) {
    technicalTaskPending.projectId = ''
    technicalTaskPending.taskId = ''
    localStorage.removeItem(TECH_TASK_PENDING_KEY)
  }
  technicalTaskPoller.value?.stop()
  technicalTaskPoller.value = null
}

function restoreTechnicalTaskPending() {
  const raw = localStorage.getItem(TECH_TASK_PENDING_KEY)
  if (!raw) return
  try {
    const data = JSON.parse(raw)
    if (data?.projectId && data?.taskId) {
      technicalTaskPending.projectId = String(data.projectId)
      technicalTaskPending.taskId = String(data.taskId)
      ensureTechnicalGenerationTiming(data.projectId, data.taskType || 'GENERATE_FULL', {
        taskId: data.taskId,
        startedAt: Number(data.startedAt || 0)
      })
      technicalTaskPollErrorCount.value = 0
      technicalTaskPollTick.value = 0
      technicalTaskLastFinishedNodes.value = -1
      technicalTaskLastDetailRefreshAt = 0
      setTechnicalFullGenerating(data.projectId, true)
      startTechnicalTaskPolling(data.projectId, data.taskId)
    }
  } catch (e) {
    localStorage.removeItem(TECH_TASK_PENDING_KEY)
  }
}

function startTechnicalTaskPolling(projectId, taskId) {
  technicalTaskPoller.value?.stop()
  technicalTaskPoller.value = createSerialPoller(
    () => pollTechnicalGenerationTask(projectId, taskId, true),
    {
      interval: ({ elapsedMs }) => elapsedMs < 30000 ? 4000 : (elapsedMs < 180000 ? 6000 : 10000),
      maxBackoff: 30000,
      onError() {
        // 查询异常由 pollTechnicalGenerationTask 记录并展示，轮询器只负责串行调度。
      }
    }
  )
  technicalTaskPoller.value.start()
}

function technicalTaskTypeLabel(taskType) {
  const type = String(taskType || '').toUpperCase()
  if (type === 'RETRY_FAILED') return '重试失败章节'
  if (type === 'REWRITE_FULL') return '重编全文'
  if (type === 'GENERATE_FULL') return '生成正文'
  if (type.includes('SECTION')) return '单章节生成'
  if (type.includes('OUTLINE')) return '生成目录'
  if (type.includes('EXPORT')) return '导出任务'
  return 'AI任务'
}

function safeTechnicalTaskMessage(message, fallback) {
  return normalizeStreamErrorMessage(message, fallback)
}

async function cancelCurrentTechnicalTask() {
  const task = technicalRunningTask.value
  const projectId = selectedProject.value?.id
  if (!projectId || !task?.id) {
    ElMessage.warning('当前没有可取消的技术方案生成任务')
    return
  }
  if (!['WAITING', 'RUNNING'].includes(String(task.status || '').toUpperCase())) {
    ElMessage.warning('当前任务已结束，无需取消')
    return
  }
  try {
    await ElMessageBox.confirm(
      '确定终止本次生成吗？系统只停止尚未生成的章节，已经生成并保存成功的章节正文不会删除。终止后可点击“继续生成”补齐剩余章节。',
      '终止正文生成',
      {
        type: 'warning',
        confirmButtonText: '确认终止',
        cancelButtonText: '继续生成',
        distinguishCancelAndClose: true
      }
    )
  } catch (e) {
    return
  }
  technicalTaskCanceling.value = true
  try {
    const canceled = await cancelBidProjectTechnicalTask(projectId, task.id)
    finishTechnicalGenerationTimingFromTask(canceled || task, projectId, 'CANCELED')
    globalAiRunningTask.value = null
    clearTechnicalTaskPending(projectId, task.id)
    setTechnicalFullGenerating(projectId, false)
    await loadTechnicalSolution()
    await refreshWorkflow()
    ElMessage.success(safeTechnicalTaskMessage(canceled?.message, '已终止未生成章节，已完成章节内容已保留'))
  } catch (e) {
    ElMessage.warning('终止生成失败，请稍后重试或到任务中心查看状态')
  } finally {
    technicalTaskCanceling.value = false
  }
}

async function pollTechnicalGenerationTask(projectId, taskId, silent = true) {
  if (!projectId || !taskId || technicalTaskPollingBusy.value) return
  if (document.hidden) return
  technicalTaskPollingBusy.value = true
  try {
    const task = await getBidProjectTechnicalTask(projectId, taskId)
    const status = normalizeTechnicalTaskStatus(task)
    syncTechnicalGenerationTimingFromTask(task, projectId, status)
    globalAiRunningTask.value = isTechnicalTaskRunningStatus(status) ? task : null
    technicalTaskPollErrorCount.value = 0
    if (isTechnicalTaskRunningStatus(status)) {
      setTechnicalFullGenerating(projectId, true)
      technicalTaskPollTick.value += 1
      const finishedNodes = Number(task?.finishedNodes || task?.successNodes || 0)
      const now = Date.now()
      const progressChanged = finishedNodes !== technicalTaskLastFinishedNodes.value
      if (String(selectedProject.value?.id || '') === String(projectId || '')
        && progressChanged && now - technicalTaskLastDetailRefreshAt >= 10000) {
        technicalTaskLastFinishedNodes.value = finishedNodes
        technicalTaskLastDetailRefreshAt = now
        await loadTechnicalSolution()
        if (String(selectedProject.value?.id || '') === String(projectId)) selectLatestTechnicalPreviewLeaf()
      }
      if (technicalTaskPollTick.value % 5 === 0
        && String(selectedProject.value?.id || '') === String(projectId)) {
        await refreshWorkflow()
      }
      return
    }

    finishTechnicalGenerationTimingFromTask(task, projectId, status)
    clearTechnicalTaskPending(projectId, taskId)
    globalAiRunningTask.value = null
    setTechnicalFullGenerating(projectId, false)

    if (String(selectedProject.value?.id || '') === String(projectId || '')) {
      await loadTechnicalSolution()
      if (String(selectedProject.value?.id || '') !== String(projectId)) return
      await refreshWorkflow()
      if (String(selectedProject.value?.id || '') !== String(projectId)) return
      technicalStep.value = 5
      selectFirstGeneratedTechnicalLeaf()
    }

    notifyTechnicalTaskTerminal(projectId, taskId, status, task, silent)
  } catch (e) {
    // 生成中的查询接口偶发超时，不能把本地“生成中”状态清掉。
    // 否则用户切换菜单回来，会误以为后台任务没了，但实际上后端还在继续生成。
    const status = e?.response?.status
    technicalTaskPollErrorCount.value += 1
    setTechnicalFullGenerating(projectId, true)
    if (status === 404 || Number(e?.code ?? e?.response?.data?.code) === 500001) {
      finishTechnicalGenerationTiming({ projectId, taskId, status: 'FAILED' })
      clearTechnicalTaskPending(projectId, taskId)
      setTechnicalFullGenerating(projectId, false)
      return
    }
    if (!silent && technicalTaskPollErrorCount.value === 1) {
      ElMessage.warning('生成任务仍在后台执行，状态查询暂时失败，系统会继续自动刷新')
    }
  } finally {
    technicalTaskPollingBusy.value = false
  }
}

function notifyTechnicalTaskTerminal(projectId, taskId, status, task, silent = true) {
  const notifyKey = `${projectId || ''}:${taskId || ''}:${status || ''}`
  if (!notifyKey || technicalTaskTerminalNotifiedIds.has(notifyKey)) return
  const shouldNotify = !silent
    || ['PARTIAL', 'FAILED', 'TIMEOUT', 'CANCELED'].includes(String(status || '').toUpperCase())
  if (!shouldNotify) return
  technicalTaskTerminalNotifiedIds.add(notifyKey)
  const message = safeTechnicalTaskMessage(technicalTaskResultMessage(status, task), technicalTaskResultMessage(status, task))
  const elapsedSuffix = technicalGenerationTimingVisible.value ? `，本次用时 ${technicalGenerationElapsedText.value}` : ''
  const timedMessage = `${message}${elapsedSuffix}`
  if (status === 'FAILED' || status === 'TIMEOUT') ElMessage.error(timedMessage)
  else if (status === 'PARTIAL') ElMessage.warning(timedMessage)
  else if (status === 'CANCELED') ElMessage.warning(timedMessage)
  else ElMessage.success(timedMessage)
}

function technicalLeafTitle(node) {
  return String(node?.title || node?.name || node?.outlineTitle || '未命名章节').trim()
}

function briefTechnicalNodeList(nodes, limit = 5) {
  const list = (nodes || []).slice(0, limit).map((node) => `「${technicalLeafTitle(node)}」`)
  const remain = Math.max(0, (nodes || []).length - limit)
  return remain > 0 ? `${list.join('、')} 等 ${nodes.length} 个章节` : list.join('、')
}

function buildTechnicalExportWarnings() {
  const leaves = technicalLeafNodes.value || []
  if (!leaves.length) return ['当前没有可导出的技术方案章节。']

  const warnings = []
  const unfinished = leaves.filter((node) => !isTechnicalLeafDone(node))
  const emptyContent = leaves.filter((node) => !String(getTechnicalLeafContent(node) || '').trim())
  const tooShort = leaves.filter((node) => {
    if (!isTechnicalLeafDone(node)) return false
    const target = Number(node?.targetWordCount || node?.wordCount || 0)
    const actual = Number(node?.actualWordCount || node?.section?.actualWordCount || 0)
    if (target <= 0 || actual <= 0) return false
    return actual < Math.max(80, Math.round(target * 0.6))
  })

  if (unfinished.length) {
    warnings.push(`仍有 ${unfinished.length} 个章节未生成完成：${briefTechnicalNodeList(unfinished)}`)
  }
  if (emptyContent.length) {
    warnings.push(`发现 ${emptyContent.length} 个章节正文为空：${briefTechnicalNodeList(emptyContent)}`)
  }
  if (tooShort.length) {
    warnings.push(`发现 ${tooShort.length} 个章节生成字数明显偏少：${briefTechnicalNodeList(tooShort)}`)
  }

  return warnings
}

async function confirmTechnicalExportBeforeDownload() {
  const warnings = buildTechnicalExportWarnings()
  if (!warnings.length) return true
  try {
    await ElMessageBox.confirm(
      h('div', { class: 'technical-export-check-message' }, [
        h('p', { class: 'technical-export-check-title' }, '导出前检查发现以下问题：'),
        h('ul', { class: 'technical-export-check-list' }, warnings.map((item, index) => h('li', { key: index }, item))),
        h('p', { class: 'technical-export-check-tip' }, '可以返回处理后再导出，也可以继续导出当前版本。')
      ]),
      '导出前检查',
      {
        type: 'warning',
        confirmButtonText: '继续导出',
        cancelButtonText: '返回处理'
      }
    )
    return true
  } catch (e) {
    return false
  }
}

function notifyTechnicalWordExportSuccess(file, fallbackName) {
  const fileName = file?.originalName || fallbackName || '导出文件.docx'
  ElNotification({
    title: '导出成功',
    type: 'success',
    duration: 8000,
    message: h('div', { class: 'word-export-success-notice' }, [
      h('div', { class: 'word-export-success-name' }, fileName),
      h('div', { class: 'word-export-success-tip' }, '文件已开始下载，同时已写入下载中心。'),
      h(ElButton, {
        size: 'small',
        type: 'primary',
        plain: true,
        class: 'word-export-success-btn',
        onClick: () => router.push('/download-center')
      }, () => '查看下载中心')
    ])
  })
}

async function chooseExportFormat() {
  try {
    await ElMessageBox.confirm(
      h('div', { class: 'export-format-tip' }, [
        h('p', '请选择导出文件格式：'),
        h('p', { class: 'export-format-sub' }, 'Word 方便继续编辑，PDF 方便定稿分发。')
      ]),
      '选择导出格式',
      {
        confirmButtonText: 'Word',
        cancelButtonText: 'PDF',
        distinguishCancelAndClose: true,
        closeOnClickModal: true,
        closeOnPressEscape: true,
        type: 'info'
      }
    )
    return 'word'
  } catch (action) {
    return action === 'cancel' ? 'pdf' : ''
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function internalInfoHtml(title, lines = []) {
  return `<div style="line-height:1.8"><b>${escapeHtml(title)}</b><br/>${lines.filter(Boolean).map(i => escapeHtml(i)).join('<br/>')}</div>`
}

async function showTechnicalWordCountCheck() {
  if (!selectedProject.value?.id) return
  const data = await getBidProjectTechnicalWordCountStats(selectedProject.value.id)
  await ElMessageBox.alert(internalInfoHtml('技术方案字数检查', [
    data?.summary,
    `目标字数：${data?.targetWordCount || 0}`,
    `生成字数：${data?.actualWordCount || 0}`,
    `超字数章节：${data?.overSections || 0}`,
    `偏短章节：${data?.shortSections || 0}`
  ]), '字数检查', { dangerouslyUseHTMLString: true })
}

async function showTechnicalQualityCheck() {
  if (!selectedProject.value?.id) return
  const data = await getBidProjectTechnicalQualityCheck(selectedProject.value.id)
  await ElMessageBox.alert(internalInfoHtml('技术方案质量检查', [
    `平均分：${data?.averageScore || 0}`,
    `已检查章节：${data?.checkedSections || 0}/${data?.totalSections || 0}`,
    `需关注章节：${data?.attentionSections || 0}`,
    `建议重编章节：${data?.rewriteSections || 0}`
  ]), '质量检查', { dangerouslyUseHTMLString: true })
}

async function showTechnicalDuplicateCheck() {
  if (!selectedProject.value?.id) return
  const data = await getBidProjectTechnicalDuplicateCheck(selectedProject.value.id)
  if (!data?.recommendCompress) {
    ElMessage.success(data?.summary || '未发现明显重复内容')
    return
  }
  await ElMessageBox.confirm(internalInfoHtml('技术方案重复检查', [data?.summary, `预计可压缩：${data?.estimatedRemovableWords || 0} 字`, '是否一键压缩重复内容？']), '重复检查', { dangerouslyUseHTMLString: true, confirmButtonText: '一键压缩', cancelButtonText: '暂不处理' })
  const updated = await compressBidProjectTechnicalDuplicateSections(selectedProject.value.id)
  technicalSolution.value = updated
  ElMessage.success('重复内容已压缩')
  await loadTechnicalSolution()
}

async function reviewTechnicalByAi() {
  if (!selectedProject.value?.id) return
  const data = await reviewBidProjectTechnicalByAi(selectedProject.value.id)
  await ElMessageBox.alert(internalInfoHtml('AI审稿', [
    data?.summary,
    `审稿得分：${data?.overallScore || 0}`,
    `风险等级：${data?.riskLevel || '-'}`,
    ...(Array.isArray(data?.issues) ? data.issues.slice(0, 6).map(i => `${i.title || ''}：${i.suggestion || ''}`) : [])
  ]), 'AI二次审稿', { dangerouslyUseHTMLString: true })
}

async function exportTechnical(requestedFormat, request = {}) {
  if (!selectedProject.value?.id) return
  if (!canExportTechnicalWord.value) {
    ElMessage.warning(fullGenerating.value || isTechnicalRunningByBackend.value ? '技术方案正在生成，完成后再导出' : '仍有章节未生成完成，暂不能导出')
    return
  }
  const confirmed = await confirmTechnicalExportBeforeDownload()
  if (!confirmed) return
  const format = requestedFormat || await chooseExportFormat()
  if (!format) return
  const projectId = selectedProject.value.id
  const projectName = technicalForm.solutionName || selectedProject.value.projectName || '技术方案'
  exportingWord.value = true
  try {
    const started = await startBidProjectTechnicalExportTask(projectId, format, request)
    const task = await waitTechnicalExportTask(projectId, started?.id)
    if (selectedProject.value?.id === projectId) {
      await refreshWorkflow()
      await loadTechnicalSolution()
    }
    if (!task?.fileId) {
      ElMessage.warning('导出成功，但未返回文件ID，请到下载中心查看')
      return
    }
    const blob = await downloadFileResource(task.fileId)
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = task.originalName || `${projectName}-导出.${format === 'pdf' ? 'pdf' : 'docx'}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
    notifyTechnicalWordExportSuccess({ id: task.fileId, originalName: task.originalName }, a.download)
    return true
  } catch (e) {
    notifyRequestError(e, '导出失败，请稍后重试')
  } finally {
    exportingWord.value = false
  }
}

async function waitTechnicalExportTask(projectId, exportId) {
  if (!exportId) throw new Error('导出任务创建失败，请稍后重试')
  for (let i = 0; i < 180; i += 1) {
    const task = await getBidProjectTechnicalExportTask(projectId, exportId)
    const status = String(task?.status || '').toLowerCase()
    if (status === 'success') return task
    if (status === 'failed') throw new Error(normalizeStreamErrorMessage(task?.errorMsg, '导出失败，请稍后重试'))
    await sleep(i < 6 ? 2000 : 5000)
  }
  throw new Error('导出任务仍在执行，请稍后到下载中心查看')
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isGenerationTimingActiveStatus(status) {
  return ['WAITING', 'RUNNING', 'OUTLINE_GENERATING'].includes(String(status || '').toUpperCase())
}

function parseGenerationTimestamp(value) {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number' && Number.isFinite(value)) return value
  const timestamp = Date.parse(String(value))
  return Number.isFinite(timestamp) ? timestamp : 0
}

function formatGenerationDuration(durationMs) {
  const totalSeconds = Math.max(0, Math.floor(Number(durationMs || 0) / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
}

function persistTechnicalGenerationTiming() {
  if (!technicalGenerationTiming.projectId || !technicalGenerationTiming.startedAt) {
    localStorage.removeItem(TECH_GENERATION_TIMING_KEY)
    return
  }
  localStorage.setItem(TECH_GENERATION_TIMING_KEY, JSON.stringify({
    projectId: technicalGenerationTiming.projectId,
    taskId: technicalGenerationTiming.taskId,
    taskType: technicalGenerationTiming.taskType,
    status: technicalGenerationTiming.status,
    startedAt: technicalGenerationTiming.startedAt,
    finishedAt: technicalGenerationTiming.finishedAt
  }))
}

function restoreTechnicalGenerationTiming() {
  const raw = localStorage.getItem(TECH_GENERATION_TIMING_KEY)
  if (!raw) return
  try {
    const data = JSON.parse(raw)
    if (!data?.projectId || !Number(data?.startedAt || 0)) return
    Object.assign(technicalGenerationTiming, {
      projectId: String(data.projectId),
      taskId: String(data.taskId || ''),
      taskType: String(data.taskType || ''),
      status: String(data.status || ''),
      startedAt: Number(data.startedAt || 0),
      finishedAt: Number(data.finishedAt || 0)
    })
  } catch (e) {
    localStorage.removeItem(TECH_GENERATION_TIMING_KEY)
  }
}

function beginTechnicalGenerationTiming(projectId, taskType, options = {}) {
  if (!projectId) return
  Object.assign(technicalGenerationTiming, {
    projectId: String(projectId),
    taskId: String(options.taskId || ''),
    taskType: String(taskType || 'GENERATE_FULL').toUpperCase(),
    status: String(options.status || (String(taskType || '').toUpperCase() === 'OUTLINE_GENERATE' ? 'OUTLINE_GENERATING' : 'WAITING')).toUpperCase(),
    startedAt: Number(options.startedAt || Date.now()),
    finishedAt: 0
  })
  technicalGenerationClock.value = Date.now()
  persistTechnicalGenerationTiming()
}

function ensureTechnicalGenerationTiming(projectId, taskType, options = {}) {
  if (!projectId) return
  const normalizedProjectId = String(projectId)
  const normalizedTaskId = String(options.taskId || '')
  const sameProject = String(technicalGenerationTiming.projectId || '') === normalizedProjectId
  const sameTask = !normalizedTaskId || !technicalGenerationTiming.taskId || String(technicalGenerationTiming.taskId) === normalizedTaskId
  if (!sameProject || !sameTask || !technicalGenerationTiming.startedAt || !isGenerationTimingActiveStatus(technicalGenerationTiming.status)) {
    beginTechnicalGenerationTiming(normalizedProjectId, taskType, options)
    return
  }
  if (normalizedTaskId) technicalGenerationTiming.taskId = normalizedTaskId
  if (taskType) technicalGenerationTiming.taskType = String(taskType).toUpperCase()
  if (options.status) technicalGenerationTiming.status = String(options.status).toUpperCase()
  persistTechnicalGenerationTiming()
}

function syncTechnicalGenerationTimingFromTask(task, projectId, normalizedStatus = '') {
  if (!task || !projectId) return
  const status = String(normalizedStatus || normalizeTechnicalTaskStatus(task) || task.status || 'RUNNING').toUpperCase()
  const parsedStart = parseGenerationTimestamp(task.startTime || task.createTime)
  ensureTechnicalGenerationTiming(projectId, task.taskType || 'GENERATE_FULL', {
    taskId: task.id,
    startedAt: parsedStart || Date.now(),
    status
  })
  technicalGenerationTiming.status = status
  if (task.id) technicalGenerationTiming.taskId = String(task.id)
  if (task.taskType) technicalGenerationTiming.taskType = String(task.taskType).toUpperCase()
  if (!isGenerationTimingActiveStatus(status)) {
    technicalGenerationTiming.finishedAt = parseGenerationTimestamp(task.finishTime || task.updateTime) || Date.now()
  }
  persistTechnicalGenerationTiming()
}

function finishTechnicalGenerationTiming({ projectId, taskId = '', taskType = '', status = 'SUCCESS', startedAt = 0, finishedAt = 0 } = {}) {
  if (!projectId) return
  const normalizedProjectId = String(projectId)
  const sameProject = String(technicalGenerationTiming.projectId || '') === normalizedProjectId
  const sameTask = !taskId || !technicalGenerationTiming.taskId || String(technicalGenerationTiming.taskId) === String(taskId)
  if (!sameProject || !sameTask || !technicalGenerationTiming.startedAt) {
    beginTechnicalGenerationTiming(normalizedProjectId, taskType || 'GENERATE_FULL', {
      taskId,
      startedAt: Number(startedAt || Date.now()),
      status
    })
  }
  if (taskId) technicalGenerationTiming.taskId = String(taskId)
  if (taskType) technicalGenerationTiming.taskType = String(taskType).toUpperCase()
  technicalGenerationTiming.status = String(status || 'SUCCESS').toUpperCase()
  technicalGenerationTiming.finishedAt = Number(finishedAt || Date.now())
  technicalGenerationClock.value = technicalGenerationTiming.finishedAt
  persistTechnicalGenerationTiming()
}

function finishTechnicalGenerationTimingFromTask(task, projectId, normalizedStatus = '') {
  if (!projectId) return
  finishTechnicalGenerationTiming({
    projectId,
    taskId: task?.id,
    taskType: task?.taskType || technicalGenerationTiming.taskType,
    status: normalizedStatus || task?.status || 'SUCCESS',
    startedAt: parseGenerationTimestamp(task?.startTime || task?.createTime),
    finishedAt: parseGenerationTimestamp(task?.finishTime || task?.updateTime)
  })
}

function syncTechnicalGenerationStateFromSolution(solution, projectId) {
  if (!solution || !projectId) return
  const status = String(solution.status || '').toUpperCase()
  const outlines = getTechnicalOutlinesFromSolution(solution)
  if (status === 'OUTLINE_GENERATING' && !outlines.length) {
    ensureTechnicalGenerationTiming(projectId, 'OUTLINE_GENERATE', {
      startedAt: parseGenerationTimestamp(solution.updateTime),
      status: 'OUTLINE_GENERATING'
    })
    markTechnicalOutlinePending(projectId)
    return
  }
  const runningTask = solution.runningTask
  if (runningTask?.id && isTechnicalTaskRunningStatus(runningTask.status)) {
    syncTechnicalGenerationTimingFromTask(runningTask, projectId)
    markTechnicalTaskPending(projectId, runningTask.id, runningTask)
  }
}

function markTechnicalOutlinePending(projectId) {
  if (!projectId) return
  const id = String(projectId)
  const sameProject = String(technicalOutlinePendingProjectId.value || '') === id
  technicalOutlinePendingProjectId.value = id
  technicalGeneratingOutline.value = true
  ensureTechnicalGenerationTiming(id, 'OUTLINE_GENERATE', { status: 'OUTLINE_GENERATING' })
  localStorage.setItem(TECH_OUTLINE_PENDING_KEY, id)
  if (!sameProject || !technicalOutlinePoller.value?.active) startTechnicalOutlinePolling(id, false)
}

function clearTechnicalOutlinePending(projectId) {
  const id = projectId ? String(projectId) : technicalOutlinePendingProjectId.value
  if (!id || String(technicalOutlinePendingProjectId.value || '') === id) {
    technicalOutlinePendingProjectId.value = ''
    technicalGeneratingOutline.value = false
    localStorage.removeItem(TECH_OUTLINE_PENDING_KEY)
  }
  technicalOutlinePoller.value?.stop()
  technicalOutlinePoller.value = null
}

function restoreTechnicalOutlinePending() {
  const id = localStorage.getItem(TECH_OUTLINE_PENDING_KEY)
  if (!id) return
  technicalOutlinePendingProjectId.value = id
  technicalGeneratingOutline.value = true
  ensureTechnicalGenerationTiming(id, 'OUTLINE_GENERATE', { status: 'OUTLINE_GENERATING' })
  startTechnicalOutlinePolling(id, true)
}

function startTechnicalOutlinePolling(projectId, immediate = true) {
  if (!projectId) return
  technicalOutlinePoller.value?.stop()
  technicalOutlinePoller.value = createSerialPoller(
    async () => {
      await checkTechnicalOutlineReady(projectId, false)
      const stillPending = String(technicalOutlinePendingProjectId.value || '') === String(projectId || '')
      return stillPending ? true : { stop: true }
    },
    {
      interval: ({ elapsedMs }) => elapsedMs < 30000 ? 3000 : (elapsedMs < 180000 ? 5000 : 8000),
      maxBackoff: 30000,
      onError() {
        // 状态查询失败由业务函数累计，避免并发请求放大故障。
      }
    }
  )
  technicalOutlinePoller.value.start({ immediate })
}

function isTechnicalOutlineGeneratingStatus(status) {
  return ['OUTLINE_GENERATING'].includes(String(status || '').toUpperCase())
}

function technicalOutlineFailureMessage(solution) {
  const remark = String(solution?.remark || '').trim()
  if (remark && remark.includes('目录生成失败')) return remark
  return '技术方案目录生成失败，请稍后重试'
}

function technicalOutlinesNeedWordPreset(nodes) {
  const leaves = []
  const walk = (items) => {
    ;(items || []).forEach((node) => {
      if (!node) return
      const children = node.children || []
      if (children.length) walk(children)
      else leaves.push(node)
    })
  }
  walk(nodes || [])
  return leaves.length > 0 && leaves.some((node) => Number(node?.targetWordCount || node?.wordCount || node?.section?.targetWordCount || 0) <= 0)
}

async function checkTechnicalOutlineReady(projectId, silent = true) {
  if (!projectId || document.hidden || technicalOutlinePollingBusy.value) return false
  technicalOutlinePollingBusy.value = true
  try {
    const solution = await getBidProjectTechnicalSolution(projectId)
    technicalOutlinePollErrorCount.value = 0
    const outlines = getTechnicalOutlinesFromSolution(solution)
    const status = String(solution?.status || '').toUpperCase()

    if (!outlines.length) {
      // 后端异步生成失败后会把方案状态从 OUTLINE_GENERATING 恢复为 INFO_READY/OUTLINE_READY 等可重试状态。
      // 旧逻辑只判断“有没有目录”，导致前端 localStorage 中的 pending 状态一直不清理，页面长期停在“正在生成技术方案目录”。
      // 这里按后端状态兜底：只要已经不是 OUTLINE_GENERATING 且没有目录，就结束前端生成态，并提示可重试。
      if (!isTechnicalOutlineGeneratingStatus(status)) {
        finishTechnicalGenerationTiming({ projectId, taskType: 'OUTLINE_GENERATE', status: 'FAILED' })
        clearTechnicalOutlinePending(projectId)
        if (String(selectedProject.value?.id || '') === String(projectId)) {
          technicalSolution.value = solution
          technicalOutlines.value = []
          technicalGeneratingOutline.value = false
          technicalStep.value = Math.max(technicalStep.value, 4)
          await refreshWorkflow()
          ElMessage.error(technicalOutlineFailureMessage(solution))
        }
      }
      return false
    }

    finishTechnicalGenerationTiming({ projectId, taskType: 'OUTLINE_GENERATE', status: 'SUCCESS' })
    clearTechnicalOutlinePending(projectId)

    if (String(selectedProject.value?.id || '') === String(projectId)) {
      technicalSolution.value = solution
      technicalOutlines.value = outlines.map(mapSolutionOutlineNode)
      technicalStep.value = Math.max(technicalStep.value, 4)
      technicalGeneratingOutline.value = false
      await refreshWorkflow()
    }

    if (!silent) {
      ElMessage.success(`技术方案目录已生成，本次用时 ${technicalGenerationElapsedText.value}，请点击“开始生成”或单章节“生成”后设置目标字数`)
    }
    return true
  } catch (e) {
    // 项目已删除属于永久错误，不能作为网络抖动一直重试。
    if (Number(e?.code ?? e?.response?.data?.code) === 500001) {
      finishTechnicalGenerationTiming({ projectId, taskType: 'OUTLINE_GENERATE', status: 'FAILED' })
      clearTechnicalOutlinePending(projectId)
      technicalOutlinePollErrorCount.value = 0
      return false
    }
    technicalOutlinePollErrorCount.value += 1
    if (technicalOutlinePollErrorCount.value === 3 && String(selectedProject.value?.id || '') === String(projectId || '')) {
      ElMessage.warning('目录状态查询连续失败，系统会降低刷新频率继续检查')
    }
    if (technicalOutlinePollErrorCount.value === 6 && String(selectedProject.value?.id || '') === String(projectId || '')) {
      ElMessage.warning('目录状态查询持续失败，系统已降低刷新频率并会继续自动检查，无需手工刷新页面')
    }
    return false
  } finally {
    technicalOutlinePollingBusy.value = false
  }
}

function getTechnicalOutlinesFromSolution(solution) {
  if (!solution) return []
  if (Array.isArray(solution)) return solution
  const outlines = solution.outlines || solution.outlineList || solution.outlineTree || solution.outlineNodes || []
  return Array.isArray(outlines) ? outlines : []
}

function flattenTechnicalLeaves(nodes = []) {
  const list = []
  ;(nodes || []).forEach((node) => {
    const children = node.children || []
    if (children.length) {
      list.push(...flattenTechnicalLeaves(children))
    } else {
      list.push(node)
    }
  })
  return list
}

function isTechnicalNodeOptimizing(node) {
  return !!sectionOptimizing.value
    && !!sectionOptimizingNodeId.value
    && String(node?.id || '') === String(sectionOptimizingNodeId.value || '')
}

function isTechnicalLeafDone(node) {
  const outlineStatus = String(node?.contentStatus || '').toUpperCase()
  if (['GENERATING', 'STALE', 'FAILED', 'LOCKED'].includes(outlineStatus)) return false
  const sectionStatus = String(node?.section?.generateStatus || '').toUpperCase()
  const content = getTechnicalLeafContent(node)
  return outlineStatus === 'SUCCESS'
    || sectionStatus === 'SUCCESS'
    || (String(content || '').trim().length > 20 && Number(node?.actualWordCount || node?.section?.actualWordCount || 0) > 0)
}

function technicalNodeStatusLabel(node) {
  if (isTechnicalNodeOptimizing(node)) return `${optimizeActionLabel(sectionOptimizing.value)}中`
  const status = String(node?.contentStatus || '').toUpperCase()
  if (isTechnicalRewriteRunning.value) {
    if (status === 'GENERATING' || status === 'LOCKED') return '重编中'
    if (status === 'SUCCESS') return '已重编'
    if (status === 'FAILED') return '失败'
    return '待重编'
  }
  const mergedStatus = status || String(node?.section?.generateStatus || '').toUpperCase()
  if (mergedStatus === 'SUCCESS' || isTechnicalLeafDone(node)) return '已完成'
  if (mergedStatus === 'GENERATING' || mergedStatus === 'LOCKED') return '生成中'
  if (mergedStatus === 'FAILED') return '失败'
  if (mergedStatus === 'STALE') return '待重编'
  return '未生成'
}

function technicalNodeStatusType(node) {
  if (isTechnicalNodeOptimizing(node)) return 'warning'
  const status = String(node?.contentStatus || '').toUpperCase()
  if (isTechnicalRewriteRunning.value) {
    if (status === 'SUCCESS') return 'success'
    if (status === 'GENERATING' || status === 'LOCKED') return 'warning'
    if (status === 'FAILED') return 'danger'
    return 'info'
  }
  const mergedStatus = status || String(node?.section?.generateStatus || '').toUpperCase()
  if (mergedStatus === 'SUCCESS' || isTechnicalLeafDone(node)) return 'success'
  if (mergedStatus === 'GENERATING' || mergedStatus === 'LOCKED') return 'warning'
  if (mergedStatus === 'FAILED') return 'danger'
  return 'info'
}

function getTechnicalLeafContent(node) {
  if (!node) return ''
  return node.section?.content
    || node.section?.contentMarkdown
    || node.section?.contentHtml
    || node.content
    || node.contentMarkdown
    || ''
}

function contentSignature(value = '') {
  const text = String(value || '')
  let hash = 0
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0
  }
  return `${text.length}:${hash}`
}

function setTechnicalLeafContentLocal(node, content = '') {
  if (!node) return
  const value = String(content || '')
  if (!node.section) node.section = {}
  node.section.content = value
  node.section.contentMarkdown = value
  node.content = value
  node.contentMarkdown = value
}

function markTechnicalManualSelection(node) {
  if (!node?.id) return
  technicalManualSelectedLeafId.value = String(node.id)
  technicalAutoPreviewFollow.value = false
}

function clearTechnicalManualSelection() {
  technicalManualSelectedLeafId.value = ''
  technicalAutoPreviewFollow.value = true
}

async function selectTechnicalLeaf(node) {
  const canLeave = await confirmDiscardTechnicalSectionContentChanges()
  if (!canLeave) return
  selectedTechnicalLeaf.value = node || null
  if (node?.id) markTechnicalManualSelection(node)
  else clearTechnicalManualSelection()
  technicalSectionContentEditMode.value = false
  technicalSectionContentDraft.value = getTechnicalLeafContent(node) || ''
}

function syncSelectedTechnicalLeaf() {
  const selectedId = selectedTechnicalLeaf.value?.id || technicalManualSelectedLeafId.value
  if (!selectedId) return
  const latest = findTechnicalOutlineNodeById(technicalOutlines.value, selectedId)
  if (latest) {
    selectedTechnicalLeaf.value = latest
    if (technicalManualSelectedLeafId.value) technicalManualSelectedLeafId.value = String(latest.id)
  } else {
    selectedTechnicalLeaf.value = null
    clearTechnicalManualSelection()
  }
}

function syncTechnicalOverallRequirement() {
  technicalOverallWritingRequirement.value = technicalSolution.value?.overallWritingRequirement
    || technicalForm.outlineWritingDirection
    || ''
}

function toggleTechnicalEditMode() {
  if (!canEditTechnicalOutline.value) return
  technicalEditMode.value = !technicalEditMode.value
  if (technicalEditMode.value) {
    technicalEditTab.value = 'word'
    syncTechnicalOverallRequirement()
  }
}

async function reloadTechnicalAfterOutlineEdit(successMsg) {
  await loadTechnicalSolution()
  await refreshWorkflow()
  if (successMsg) ElMessage.success(successMsg)
}

async function onTechnicalNodeWordChange({ node, value }) {
  if (!node?.id) return
  const targetWordCount = normalizeTargetWordCount(value)
  await updateBidProjectTechnicalOutlineWordCount(selectedProject.value?.id, node.id, targetWordCount)
  node.targetWordCount = targetWordCount
  node.wordCount = targetWordCount
  await reloadTechnicalAfterOutlineEdit('字数已保存')
}

async function onTechnicalBatchWord({ node, value }) {
  if (!node?.id) return
  await batchUpdateBidProjectTechnicalOutlineWordCount(selectedProject.value?.id, node.id, normalizeTargetWordCount(value))
  await reloadTechnicalAfterOutlineEdit('下级章节字数已批量修改')
}

async function onTechnicalAllBatchWord() {
  if (!selectedProject.value?.id || technicalAllWordCount.value === '') return
  const targetWordCount = normalizeTargetWordCount(technicalAllWordCount.value)
  const label = targetWordCount == null ? '不指定字数，由 AI 灵活生成' : `统一设置为 ${targetWordCount} 字`
  await ElMessageBox.confirm(`确定将全部未生成的末级章节${label}吗？`, '整份方案统一设置', { type: 'warning' })
  technicalAllWordUpdating.value = true
  try {
    await batchUpdateBidProjectTechnicalAllOutlineWordCount(selectedProject.value.id, targetWordCount)
    await reloadTechnicalAfterOutlineEdit(targetWordCount == null ? '全部章节已改为 AI 灵活生成' : '全部章节字数已统一修改')
  } finally {
    technicalAllWordUpdating.value = false
  }
}

async function onSaveTechnicalOverallRequirement() {
  const solutionId = technicalSolution.value?.id
  if (!solutionId) {
    ElMessage.warning('当前技术方案缺少方案ID')
    return
  }
  await saveBidProjectTechnicalOverallWritingRequirement(selectedProject.value?.id, technicalOverallWritingRequirement.value || '')
  technicalForm.outlineWritingDirection = technicalOverallWritingRequirement.value || ''
  await reloadTechnicalAfterOutlineEdit('整体编写要求已保存')
}

async function streamTechnicalOverallDirection() {
  if (!technicalOutlines.value.length) {
    ElMessage.warning('请先生成目录')
    return
  }
  const firstLeaf = flattenTechnicalLeaves(technicalOutlines.value)[0]
  if (!firstLeaf?.id) {
    ElMessage.warning('没有可参考的章节')
    return
  }
  technicalOverallWritingRequirement.value = ''
  technicalStreamingOutlineId.value = firstLeaf.id
  try {
    await streamBidProjectTechnicalWritingDirection(selectedProject.value?.id, firstLeaf.id, {
      title: technicalForm.solutionName || selectedProject.value?.projectName || '技术方案',
      overall: true
    }, {
      onMessage(chunk) {
        technicalOverallWritingRequirement.value += chunk
      },
      onError(message) {
        ElMessage.error(message || 'AI帮写失败')
      }
    })
  } finally {
    technicalStreamingOutlineId.value = null
  }
}

async function onTechnicalAiWriteDirection(node) {
  if (!node?.id) return
  node.writingDirection = ''
  technicalStreamingOutlineId.value = node.id
  try {
    await streamBidProjectTechnicalWritingDirection(selectedProject.value?.id, node.id, {
      title: node.title,
      overallWritingRequirement: technicalOverallWritingRequirement.value || technicalForm.outlineWritingDirection || ''
    }, {
      onMessage(chunk) {
        node.writingDirection = `${node.writingDirection || ''}${chunk}`
      },
      onError(message) {
        ElMessage.error(message || 'AI帮写失败')
      }
    })
  } finally {
    technicalStreamingOutlineId.value = null
  }
}

async function onTechnicalSaveWritingConfig(node) {
  if (!node?.id) return
  await updateBidProjectTechnicalWritingConfig(selectedProject.value?.id, node.id, {
    title: node.title,
    writingDirection: node.writingDirection || '',
    writingRequirement: node.writingRequirement || '',
    writingStyle: node.writingStyle || 'GENERAL'
  })
  await reloadTechnicalAfterOutlineEdit('编写配置已保存')
}

function openTechnicalAddNodeDialog(node) {
  if (!node?.id) return
  technicalAddBaseNode.value = node
  technicalAddNodeForm.title = ''
  technicalAddNodeForm.insertType = 'CHILD'
  technicalAddNodeForm.targetWordCount = null
  technicalAddNodeVisible.value = true
}

async function onTechnicalAddNode() {
  if (!technicalAddBaseNode.value?.id) return
  if (!technicalAddNodeForm.title?.trim()) {
    ElMessage.warning('请输入节点标题')
    return
  }
  if (!Number(technicalAddNodeForm.targetWordCount || 0)) {
    ElMessage.warning('请选择目标字数，或先使用“设置方案篇幅”统一分配')
    return
  }
  await addBidProjectTechnicalOutlineNode(selectedProject.value?.id, technicalAddBaseNode.value.id, {
    ...technicalAddNodeForm,
    targetWordCount: Number(technicalAddNodeForm.targetWordCount),
    title: technicalAddNodeForm.title.trim()
  })
  technicalAddNodeVisible.value = false
  await reloadTechnicalAfterOutlineEdit('节点已新增')
}

async function onTechnicalDeleteNodes() {
  if (!technicalDeleteIds.value.length) return
  try {
    await ElMessageBox.confirm('删除节点后，其下所有子节点及已生成正文将一并删除，是否继续？', '确认删除', { type: 'warning' })
  } catch (e) {
    return
  }
  await deleteBidProjectTechnicalOutlineNodes(selectedProject.value?.id, technicalDeleteIds.value)
  technicalDeleteIds.value = []
  await reloadTechnicalAfterOutlineEdit('节点已删除')
}

async function onTechnicalMoveNode({ node, direction }) {
  if (!node?.id) return
  await moveBidProjectTechnicalOutlineNode(selectedProject.value?.id, node.id, direction)
  await reloadTechnicalAfterOutlineEdit('排序已更新')
}

function normalizeSectionContent(value) {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
}

function startEditTechnicalSectionContent() {
  if (!canEditTechnicalSectionContent.value) return
  technicalSectionContentDraft.value = selectedTechnicalLeafContent.value || ''
  technicalSectionContentBase.value = selectedTechnicalLeafContent.value || ''
  technicalSectionContentEditMode.value = true
}

async function confirmDiscardTechnicalSectionContentChanges() {
  if (!technicalSectionContentEditMode.value || !technicalSectionContentDirty.value) return true
  try {
    await ElMessageBox.confirm('当前章节正文有未保存修改，是否放弃这些修改？', '未保存修改', {
      type: 'warning',
      confirmButtonText: '放弃修改',
      cancelButtonText: '继续编辑'
    })
    return true
  } catch (e) {
    return false
  }
}

async function cancelEditTechnicalSectionContent() {
  const canLeave = await confirmDiscardTechnicalSectionContentChanges()
  if (!canLeave) return
  technicalSectionContentDraft.value = selectedTechnicalLeafContent.value || ''
  technicalSectionContentBase.value = selectedTechnicalLeafContent.value || ''
  technicalSectionContentEditMode.value = false
}

async function copyTechnicalSectionContent() {
  if (!canCopyTechnicalSection.value) {
    ElMessage.warning('技术方案正在生成中，完成后再复制正文')
    return
  }
  const content = String(selectedTechnicalLeafDisplayContent.value || '').trim()
  const preservedImageMarkers = collectTechnicalImageMarkers(content)
  if (!content) {
    ElMessage.warning('当前章节暂无正文可复制')
    return
  }

  const title = String(selectedTechnicalLeaf.value?.title || '').trim()
  const text = title ? `${title}

${content}` : content

  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      fallbackCopyText(text)
    }
    ElMessage.success('章节正文已复制')
  } catch (e) {
    try {
      fallbackCopyText(text)
      ElMessage.success('章节正文已复制')
    } catch (err) {
      ElMessage.error('复制失败，请手动选择正文复制')
    }
  }
}

function fallbackCopyText(text) {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', 'readonly')
  textarea.style.position = 'fixed'
  textarea.style.left = '-9999px'
  textarea.style.top = '-9999px'
  document.body.appendChild(textarea)
  textarea.select()
  document.execCommand('copy')
  document.body.removeChild(textarea)
}

const SECTION_OPTIMIZE_REQUIREMENT_MARKER = '【本次单章处理要求】'

function sectionStoredWritingRequirement(node) {
  return String(node?.writingRequirement || node?.section?.writingRequirement || '').split(SECTION_OPTIMIZE_REQUIREMENT_MARKER)[0].trim()
}

function sectionOptimizeInstruction(type, title, content, targetWordCount) {
  const name = String(title || '当前章节').trim()
  const body = String(content || '').trim()
  const target = Number(targetWordCount || 0) > 0 ? Number(targetWordCount || 0) : 600
  if (type === 'EXPAND') {
    return `请对“${name}”进行扩写。要求：1. 保留原文核心观点和投标响应逻辑；2. 增加实施步骤、保障措施、交付成果、风险控制、服务承诺等内容；3. 语言正式、专业、可直接放入投标文件；4. 目标字数约 ${target} 字；5. 只输出扩写后的章节正文，不要解释。\n\n【已有正文】\n${body}`
  }
  if (type === 'SHRINK') {
    return `请对“${name}”进行缩写。要求：1. 保留关键响应点、技术措施和承诺事项；2. 删除重复、空泛和口号化表达；3. 逻辑清晰、表达凝练；4. 目标字数约 ${target} 字；5. 只输出缩写后的章节正文，不要解释。\n\n【已有正文】\n${body}`
  }
  if (type === 'REWRITE') {
    return `请重新撰写“${name}”。要求：1. 结合招标文件采购需求和评分标准；2. 参考原文思路但不要机械复述；3. 内容要更正式、更完整、更适合投标文件；4. 目标字数约 ${target} 字；5. 只输出重写后的章节正文，不要解释。\n\n【原章节正文】\n${body}`
  }
  return `请对“${name}”进行润色。要求：1. 不改变原文核心意思和承诺边界；2. 优化语句、逻辑衔接和专业表达；3. 去掉口语化、重复和空泛内容；4. 保持投标文件正式严谨风格；5. 只输出润色后的章节正文，不要解释。\n\n【已有正文】\n${body}`
}

function sectionOptimizeWritingRequirement(type, node, content, targetWordCount) {
  const storedRequirement = sectionStoredWritingRequirement(node)
  const optimizeInstruction = sectionOptimizeInstruction(type, node?.title, content, targetWordCount)
  return `${storedRequirement ? storedRequirement + '\n\n' : ''}${SECTION_OPTIMIZE_REQUIREMENT_MARKER}\n${optimizeInstruction}`
}

function sectionOptimizeTargetWordCount(type, node, content) {
  const current = Number(node?.actualWordCount || node?.section?.actualWordCount || 0)
  const target = Number(node?.targetWordCount || node?.wordCount || node?.section?.targetWordCount || 0)
  const base = target > 0 ? target : (current > 0 ? current : countTextWords(content))
  if (type === 'EXPAND') return Math.max(600, Math.round(base * 1.35))
  if (type === 'SHRINK') return Math.max(300, Math.round(base * 0.65))
  return Math.max(300, base || 600)
}

function optimizeActionLabel(type) {
  if (type === 'EXPAND') return '扩写'
  if (type === 'SHRINK') return '缩写'
  if (type === 'REWRITE') return '重写'
  return '润色'
}

function maxAcceptableFrontendWords(targetWordCount) {
  const target = Math.max(1, Number(targetWordCount || 0))
  return target < 500 ? target + 80 : Math.round(target * 1.15)
}

function openTechnicalShortenDialog() {
  if (!canOptimizeTechnicalSection.value || !selectedTechnicalLeaf.value?.id) return
  const node = selectedTechnicalLeaf.value
  const suggested = Number(node?.targetWordCount || node?.wordCount || node?.section?.targetWordCount || 300)
  const target = suggested > 0 ? suggested : 300
  technicalShortenTargetMode.value = technicalShortenPresetOptions.includes(target) ? String(target) : 'CUSTOM'
  technicalShortenCustomWordCount.value = target
  technicalShortenDialogVisible.value = true
}

async function confirmTechnicalShortenSection() {
  const target = technicalShortenTargetMode.value === 'CUSTOM' ? Number(technicalShortenCustomWordCount.value) : Number(technicalShortenTargetMode.value)
  if (!target || target <= 0) {
    ElMessage.warning('请输入有效目标字数')
    return
  }
  technicalShortenDialogVisible.value = false
  await optimizeTechnicalSection('SHRINK', target)
}

async function optimizeTechnicalSection(type = 'POLISH', customTargetWordCount = null) {
  await loadGlobalAiRunningTask()
  if (hasOtherAiTaskRunning.value) {
    ElMessage.warning('已有其他AI生成任务正在执行，请等待完成后再操作')
    return
  }
  if (!canOptimizeTechnicalSection.value || !selectedTechnicalLeaf.value?.id) return
  const node = selectedTechnicalLeaf.value
  const content = String(selectedTechnicalLeafDisplayContent.value || '').trim()
  if (!content) {
    ElMessage.warning('当前章节暂无正文')
    return
  }
  const targetWordCount = Number(customTargetWordCount || 0) > 0
    ? Number(customTargetWordCount)
    : sectionOptimizeTargetWordCount(type, node, content)
  const label = optimizeActionLabel(type)
  sectionOptimizing.value = type
  sectionOptimizingNodeId.value = String(node.id || '')
  sectionStreamingText.value = ''
  technicalSectionContentEditMode.value = false
  try {
    await streamBidProjectTechnicalSection(selectedProject.value?.id, node.id, {
      title: node.title,
      targetWordCount,
      action: type === 'SHRINK' ? 'SHORTEN' : type,
      sourceContent: content,
      maxRewriteAttempts: type === 'SHRINK' ? 3 : undefined,
      chartLevel: node.chartLevel || sectionForm.chartLevel || 'NONE',
      tableLevel: node.tableLevel || sectionForm.tableLevel || 'NONE',
      imageLevel: node.imageLevel || sectionForm.imageLevel || 'NONE',
      knowledgeIds: stringifyKnowledgeIds(node.knowledgeIds || sectionForm.knowledgeIds || ''),
      fileResourceIds: node.fileResourceIds || '',
      writingDirection: node.writingDirection || '',
      writingRequirement: sectionOptimizeWritingRequirement(type, node, content, targetWordCount),
      writingStyle: node.writingStyle || fullGenerateForm.writingStyle || 'GENERAL',
      overwrite: true
    }, {
      onMessage(chunk) {
        sectionStreamingText.value += chunk
      },
      onError(message) {
        ElMessage.error(message || `${label}失败`)
      }
    })
    await loadTechnicalSolution()
    await refreshWorkflow()
    const latest = findTechnicalOutlineNodeById(technicalOutlines.value, node.id)
    selectedTechnicalLeaf.value = latest || selectedTechnicalLeaf.value
    if (preservedImageMarkers.length) {
      await restoreTechnicalImagesIfNeeded(node.id, preservedImageMarkers)
    }
    technicalStep.value = Math.max(technicalStep.value, 5)
    const latestActual = outlineActualWordCount(selectedTechnicalLeaf.value) || countTextWords(getTechnicalLeafContent(selectedTechnicalLeaf.value) || '')
    if (type === 'SHRINK' && latestActual > maxAcceptableFrontendWords(targetWordCount)) {
      ElMessage.warning(`缩写完成，已尽量压缩，当前 ${latestActual} 字，仍略超目标 ${targetWordCount} 字`)
    } else {
      ElMessage.success(`${label}完成`)
    }
  } finally {
    sectionOptimizing.value = ''
    sectionOptimizingNodeId.value = ''
  }
}

function countTextWords(text) {
  const value = String(text || '').trim()
  if (!value) return 0
  const chinese = (value.match(/[\u4e00-\u9fa5]/g) || []).length
  const english = (value.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length
  return chinese + english
}

function formatDateTime(value) {
  if (!value) return ''
  return String(value).replace('T', ' ').slice(0, 19)
}

function parseVersionSnapshot(snapshotJson) {
  if (!snapshotJson) return { sections: [], outlines: [] }
  try {
    const snapshot = typeof snapshotJson === 'string' ? JSON.parse(snapshotJson) : snapshotJson
    return {
      ...snapshot,
      outlines: Array.isArray(snapshot.outlines) ? snapshot.outlines : [],
      sections: Array.isArray(snapshot.sections) ? snapshot.sections : []
    }
  } catch (e) {
    return { sections: [], outlines: [] }
  }
}

function currentTechnicalSectionWordCount(outlineId) {
  if (!outlineId) return 0
  const node = findTechnicalOutlineNodeById(technicalOutlines.value || [], outlineId)
  return outlineActualWordCount(node) || countTextWords(getTechnicalLeafContent(node))
}

async function openTechnicalVersionDialog() {
  if (!selectedProject.value?.id || !technicalSolution.value?.id) {
    ElMessage.warning('请先生成技术方案')
    return
  }
  technicalVersionDialogVisible.value = true
  technicalVersionLoading.value = true
  selectedTechnicalVersion.value = null
  try {
    technicalVersionList.value = await listBidProjectTechnicalVersions(selectedProject.value.id)
    if (technicalVersionList.value.length) {
      await selectTechnicalVersion(technicalVersionList.value[0])
    }
  } finally {
    technicalVersionLoading.value = false
  }
}

async function selectTechnicalVersion(item) {
  if (!item?.id || !selectedProject.value?.id) return
  selectedTechnicalVersion.value = item
  if (!item.snapshotJson) {
    const detail = await getBidProjectTechnicalVersion(selectedProject.value.id, item.id)
    const index = technicalVersionList.value.findIndex((v) => String(v.id || '') === String(item.id || ''))
    if (index >= 0) technicalVersionList.value[index] = { ...technicalVersionList.value[index], ...detail }
    selectedTechnicalVersion.value = { ...item, ...detail }
  }
}

async function onRestoreTechnicalVersion(item) {
  if (!selectedProject.value?.id || !item?.id) return
  try {
    await ElMessageBox.confirm(
      `确认恢复到 V${item.versionNo}？系统会先自动保存当前技术方案快照，然后用该版本覆盖当前章节正文。`,
      '恢复技术方案历史版本',
      { type: 'warning', confirmButtonText: '恢复版本', cancelButtonText: '取消' }
    )
    technicalVersionRestoring.value = true
    technicalSolution.value = await restoreBidProjectTechnicalVersion(selectedProject.value.id, item.id)
    hydrateTechnicalOutlinesFromSolution(technicalSolution.value)
    await refreshWorkflow()
    technicalVersionDialogVisible.value = false
    ElMessage.success('技术方案历史版本已恢复')
  } catch (e) {
    // 取消或业务异常交给全局拦截器处理。
  } finally {
    technicalVersionRestoring.value = false
  }
}

async function onRestoreTechnicalVersionSection(section) {
  if (!selectedProject.value?.id || !selectedTechnicalVersion.value?.id || !section?.outlineId) return
  try {
    await ElMessageBox.confirm(
      `确认只恢复“${section.title || '当前章节'}”？系统会先保存当前技术方案快照，然后用历史版本覆盖该章节正文。`,
      '恢复技术方案单章节',
      { type: 'warning', confirmButtonText: '恢复本章', cancelButtonText: '取消' }
    )
    technicalVersionRestoring.value = true
    technicalSolution.value = await restoreBidProjectTechnicalVersionSection(selectedProject.value.id, selectedTechnicalVersion.value.id, section.outlineId)
    hydrateTechnicalOutlinesFromSolution(technicalSolution.value)
    await refreshWorkflow()
    ElMessage.success('章节已恢复')
  } catch (e) {
    // 取消或业务异常交给全局拦截器处理。
  } finally {
    technicalVersionRestoring.value = false
  }
}

function openTechnicalImagePicker() {
  if (!selectedTechnicalLeaf.value?.id) {
    ElMessage.warning('请先选择要插图的章节')
    return
  }
  if (!canInsertTechnicalImage.value) {
    ElMessage.warning('当前章节暂不能插入配图，请等待生成任务完成')
    return
  }
  if (!technicalSectionContentEditMode.value) {
    startEditTechnicalSectionContent()
  }
  technicalImageInsertTarget = { projectId: selectedProject.value?.id, outlineId: selectedTechnicalLeaf.value?.id }
  technicalSectionEditorRef.value?.rememberSelection?.()
  imagePickerVisible.value = true
}

async function insertTechnicalImage(payload) {
  if (!payload) return
  const marker = payload.marker || buildImageMarker(payload)
  if (!marker) {
    ElMessage.warning('图片信息不完整，无法插入')
    return
  }
  if (!selectedProject.value?.id || !selectedTechnicalLeaf.value?.id) {
    ElMessage.warning('请先选择要插图的章节')
    return
  }
  if (technicalImageInsertTarget && (technicalImageInsertTarget.projectId !== selectedProject.value?.id || technicalImageInsertTarget.outlineId !== selectedTechnicalLeaf.value?.id)) {
    ElMessage.warning('章节已切换，请在目标章节重新选择配图')
    return
  }
  if (technicalSectionContentEditMode.value && technicalSectionEditorRef.value?.insertImage) {
    await technicalSectionEditorRef.value.insertImage(marker)
    ElMessage.success('配图已插入草稿，点击保存后生效')
    return
  }
  const current = String(technicalSectionContentEditMode.value ? technicalSectionContentDraft.value : selectedTechnicalLeafDisplayContent.value || '')
  const prefix = current.trimEnd()
  const nextContent = `${prefix}${prefix ? '\n\n' : ''}${marker}\n`
  technicalSectionContentDraft.value = nextContent
  technicalSectionContentEditMode.value = true

  nextTick(() => focusTechnicalSectionEditor(true))
  ElMessage.success('配图已插入草稿，点击保存后生效')

}

function buildImageMarker(payload) {
  const image = payload?.image || payload
  const fileId = image?.fileResourceId || image?.fileId
  if (!fileId) return ''
  const caption = sanitizeImageCaption(payload?.caption || image?.description || image?.imageName || image?.originalName || '图片')
  const width = normalizeImageWidth(payload?.width || 680)
  const align = normalizeImageAlign(payload?.align || 'center')
  return buildTechnicalImageMarker({
    fileId,
    alt: caption,
    width,
    align,
    imageId: image?.id || ''
  })
}

function buildTechnicalImageMarker({ fileId, alt, width, align, imageId }) {
  const safeAlt = sanitizeImageCaption(alt || '图片')
  const params = new URLSearchParams()
  params.set('width', String(normalizeImageWidth(width || 680)))
  params.set('align', normalizeImageAlign(align || 'center'))
  if (imageId) params.set('imageId', String(imageId))
  return `![${safeAlt}](aibid-file://${fileId}?${params.toString()})`
}

function sanitizeImageCaption(value) {
  return String(value || '图片')
    .replace(/[\[\]()]|\r|\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || '图片'
}

function normalizeImageWidth(value) {
  const width = Number(value || 680)
  if (!Number.isFinite(width)) return 680
  return Math.min(Math.max(Math.round(width), 120), 1200)
}

function normalizeImageAlign(value) {
  return ['left', 'center', 'right'].includes(String(value || '')) ? String(value) : 'center'
}

function parseTechnicalImageMarker(line = '') {
  const match = String(line || '').trim().match(/^!\[([^\]]*)\]\(aibid-file:\/\/([^)?\s]+)(?:\?([^)]*))?\)$/)
  if (!match) return null
  const query = {}
  String(match[3] || '').split('&').forEach((item) => {
    if (!item) return
    const [key, value] = item.split('=')
    if (!key) return
    try {
      query[decodeURIComponent(key)] = decodeURIComponent(value || '')
    } catch (e) {
      query[key] = value || ''
    }
  })
  return {
    alt: match[1],
    fileId: match[2],
    width: query.width || 680,
    align: query.align || 'center',
    imageId: query.imageId || ''
  }
}

function findTechnicalImageLineIndex(lines, block) {
  const lineIndex = Number(block?.lineIndex)
  if (Number.isInteger(lineIndex) && lines[lineIndex]?.trim() === String(block?.rawLine || '').trim()) {
    return lineIndex
  }
  if (block?.rawLine) {
    const index = lines.findIndex((line) => line.trim() === String(block.rawLine).trim())
    if (index >= 0) return index
  }
  if (block?.fileId) {
    return lines.findIndex((line) => line.includes(`aibid-file://${block.fileId}`))
  }
  return -1
}

async function applyTechnicalImageMarkerChange(block, nextLine, message = '图片设置已更新并保存') {
  if (technicalSectionContentSaving.value) {
    ElMessage.warning('当前章节正在保存，请稍后再操作图片设置')
    return
  }
  const source = String(technicalSectionContentEditMode.value ? technicalSectionContentDraft.value : selectedTechnicalLeafContent.value || '')
  const lines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const index = findTechnicalImageLineIndex(lines, block)
  if (index < 0) {
    ElMessage.warning('未找到图片引用，请刷新后重试')
    return
  }
  if (nextLine === null) {
    lines.splice(index, 1)
    if (lines[index] === '' && lines[index - 1] === '') lines.splice(index, 1)
  } else {
    lines[index] = nextLine
  }
  const nextContent = lines.join('\n')
  technicalSectionContentDraft.value = nextContent

  // 先更新当前章节本地正文，让预览区立即切换“小 / 中 / 大 / 对齐”的选中状态和图片尺寸。
  // 后端保存成功后会再刷新一次，确保 Word 导出和页面数据一致。
  setTechnicalLeafContentLocal(selectedTechnicalLeaf.value, nextContent)
  const outlineNode = findTechnicalOutlineNodeById(technicalOutlines.value, selectedTechnicalLeaf.value?.id)
  if (outlineNode && outlineNode !== selectedTechnicalLeaf.value) setTechnicalLeafContentLocal(outlineNode, nextContent)

  if (!selectedProject.value?.id || !selectedTechnicalLeaf.value?.id) {
    technicalSectionContentEditMode.value = true
    nextTick(() => focusTechnicalSectionEditor())
    ElMessage.warning('图片设置已写入草稿，但缺少项目或章节信息，请手动保存本章')
    return
  }

  // 图片大小、对齐、说明和删除引用属于章节配图设置，点击后应立即落库。
  // 否则只会改编辑草稿，用户在预览区看不到变化，导出 Word 也仍然使用旧设置。
  technicalSectionContentSaving.value = true
  try {
    await updateBidProjectTechnicalSectionContent(
      selectedProject.value.id,
      selectedTechnicalLeaf.value.id,
      normalizeSectionContent(nextContent)
    )
    await loadTechnicalSolution()
    const latest = findTechnicalOutlineNodeById(technicalOutlines.value, selectedTechnicalLeaf.value.id)
    selectedTechnicalLeaf.value = latest || selectedTechnicalLeaf.value
    technicalSectionContentEditMode.value = false
    ElMessage.success(message)
  } catch (e) {
    // 自动保存失败时不丢操作，保留编辑草稿，用户可以手动保存。
    technicalSectionContentEditMode.value = true
    nextTick(() => focusTechnicalSectionEditor())
    ElMessage.warning('图片设置已写入编辑草稿，但自动保存失败，请手动保存本章')
  } finally {
    technicalSectionContentSaving.value = false
  }
}

function collectTechnicalImageMarkers(content = '') {
  const lines = String(content || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const markers = []
  const seen = new Set()
  lines.forEach((line) => {
    const trimmed = String(line || '').trim()
    if (!trimmed || !parseTechnicalImageMarker(trimmed)) return
    if (seen.has(trimmed)) return
    seen.add(trimmed)
    markers.push(trimmed)
  })
  return markers
}

function mergePreservedTechnicalImages(content = '', markers = []) {
  const text = String(content || '').trimEnd()
  const missing = (markers || []).filter((marker) => marker && !text.includes(marker))
  if (!missing.length) return content
  return `${text}${text ? '\n\n' : ''}${missing.join('\n\n')}\n`
}

async function restoreTechnicalImagesIfNeeded(nodeId, markers = []) {
  if (!selectedProject.value?.id || !nodeId || !markers?.length) return false
  const latestNode = findTechnicalOutlineNodeById(technicalOutlines.value, nodeId)
  const latestContent = getTechnicalLeafContent(latestNode || selectedTechnicalLeaf.value) || ''
  const merged = mergePreservedTechnicalImages(latestContent, markers)
  if (merged === latestContent) return false
  await updateBidProjectTechnicalSectionContent(selectedProject.value.id, nodeId, normalizeSectionContent(merged))
  await loadTechnicalSolution()
  const refreshed = findTechnicalOutlineNodeById(technicalOutlines.value, nodeId)
  selectedTechnicalLeaf.value = refreshed || selectedTechnicalLeaf.value
  return true
}

function focusTechnicalSectionEditor(moveToEnd = false) {
  if (technicalSectionEditorRef.value?.focus) { technicalSectionEditorRef.value.focus(moveToEnd); return }
  const input = technicalSectionEditorRef.value?.textarea || technicalSectionEditorRef.value?.$el?.querySelector?.('textarea')
  if (!input) return
  input.focus()
  if (moveToEnd) input.selectionStart = input.selectionEnd = input.value.length
}

async function updateTechnicalImageWidth({ block, width }) {
  const parsed = parseTechnicalImageMarker(block?.rawLine)
  if (!parsed) return
  await applyTechnicalImageMarkerChange(block, buildTechnicalImageMarker({ ...parsed, width }), '图片宽度已调整并保存')
}

async function updateTechnicalImageAlign({ block, align }) {
  const parsed = parseTechnicalImageMarker(block?.rawLine)
  if (!parsed) return
  await applyTechnicalImageMarkerChange(block, buildTechnicalImageMarker({ ...parsed, align }), '图片对齐方式已调整并保存')
}

async function editTechnicalImageCaption({ block }) {
  const parsed = parseTechnicalImageMarker(block?.rawLine)
  if (!parsed) return
  try {
    const { value } = await ElMessageBox.prompt('请输入图片说明，只修改当前章节中的说明，不会修改图片库原图。', '编辑图片说明', {
      inputValue: parsed.alt || '',
      inputPlaceholder: '例如：图 2-1 施工现场塔吊作业情况',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValidator: (value) => String(value || '').trim().length > 0 || '图片说明不能为空'
    })
    await applyTechnicalImageMarkerChange(block, buildTechnicalImageMarker({ ...parsed, alt: value }), '图片说明已修改并保存')
  } catch (e) {
    // 用户取消。
  }
}

async function deleteTechnicalImageReference({ block }) {
  try {
    await ElMessageBox.confirm('只删除当前章节中的图片引用，不会删除资料库图片。确认删除？', '删除图片引用', {
      type: 'warning',
      confirmButtonText: '删除引用',
      cancelButtonText: '取消'
    })
    await applyTechnicalImageMarkerChange(block, null, '图片引用已删除并保存')
  } catch (e) {
    // 用户取消。
  }
}

async function saveTechnicalSectionContent() {
  if (!selectedTechnicalLeaf.value?.id) return
  const content = normalizeSectionContent(technicalSectionContentDraft.value)
  if (!technicalSectionContentDirty.value) {
    ElMessage.info('正文没有修改，无需保存')
    return
  }
  if (!content.trim()) {
    ElMessage.warning('正文内容不能为空')
    return
  }
  technicalSectionContentSaving.value = true
  try {
    await updateBidProjectTechnicalSectionContent(selectedProject.value?.id, selectedTechnicalLeaf.value.id, content, technicalSectionContentBase.value)
    await loadTechnicalSolution()
    const latest = findTechnicalOutlineNodeById(technicalOutlines.value, selectedTechnicalLeaf.value.id)
    selectedTechnicalLeaf.value = latest || selectedTechnicalLeaf.value
    technicalSectionContentEditMode.value = false
    ElMessage.success('正文已保存')
  } finally {
    technicalSectionContentSaving.value = false
  }
}

function selectFirstGeneratedTechnicalLeaf() {
  if (!technicalAutoPreviewFollow.value && selectedTechnicalLeaf.value?.id) {
    syncSelectedTechnicalLeaf()
    return
  }
  const leaf = technicalLeafNodes.value.find(isTechnicalLeafDone) || technicalLeafNodes.value[0]
  if (leaf) selectedTechnicalLeaf.value = leaf
}

function selectLatestTechnicalPreviewLeaf() {
  const leaves = technicalLeafNodes.value || []
  if (!leaves.length) return

  // 全文生成期间会定时刷新目录。用户已经手动点选章节时，必须保留用户选择；
  // 只有用户尚未手动选择时，才自动跟随正在生成或最后生成的章节。
  if (!technicalAutoPreviewFollow.value && selectedTechnicalLeaf.value?.id) {
    syncSelectedTechnicalLeaf()
    return
  }

  const generating = leaves.find((node) => ['GENERATING', 'LOCKED'].includes(String(node?.contentStatus || '').toUpperCase()))
  const generated = [...leaves].reverse().find(isTechnicalLeafDone)
  const target = generating || generated || leaves[0]
  if (target?.id && String(selectedTechnicalLeaf.value?.id || '') !== String(target.id || '')) {
    selectedTechnicalLeaf.value = target
  }
}

function findTechnicalOutlineNodeById(nodes = [], id) {
  for (const node of nodes || []) {
    if (String(node.id || '') === String(id || '')) return node
    const child = findTechnicalOutlineNodeById(node.children || [], id)
    if (child) return child
  }
  return null
}

function openTechnicalSectionDialog(node) {
  if (!node?.id) {
    ElMessage.warning('当前目录节点缺少ID，请重新生成目录后再试')
    return
  }
  if (hasOtherAiTaskRunning.value) {
    ElMessage.warning('已有其他AI生成任务正在执行，请等待完成后再操作')
    return
  }
  if (isTechnicalBusy.value) {
    ElMessage.warning('全文正在生成中，请完成后再单独重编章节')
    return
  }
  const targetWordCount = normalizeTargetWordCount(node.targetWordCount ?? node.wordCount ?? node.section?.targetWordCount)
  sectionNode.value = node
  selectedTechnicalLeaf.value = node
  markTechnicalManualSelection(node)
  Object.assign(sectionForm, {
    title: node.title,
    targetWordCount,
    chartLevel: node.chartLevel || node.section?.chartLevel || sectionForm.chartLevel || 'NONE',
    tableLevel: node.tableLevel || node.section?.tableLevel || sectionForm.tableLevel || 'NONE',
    imageLevel: node.imageLevel || node.section?.imageLevel || sectionForm.imageLevel || 'NONE',
    knowledgeIds: node.knowledgeIds || '',
    fileResourceIds: node.fileResourceIds || '',
    writingDirection: node.writingDirection || '',
    writingRequirement: node.writingRequirement || '',
    writingStyle: node.writingStyle || 'GENERAL',
    overwrite: true
  })
  sectionStreamingText.value = ''
  sectionDialogVisible.value = true
}

async function generateTechnicalSection() {
  if (sectionGenerating.value || !sectionNode.value?.id || !selectedProject.value?.id) return
  const projectId = selectedProject.value.id
  const nodeId = sectionNode.value.id
  const currentNode = findTechnicalOutlineNodeById(technicalOutlines.value, nodeId) || sectionNode.value
  const preservedImageMarkers = collectTechnicalImageMarkers(getTechnicalLeafContent(currentNode) || '')
  const payload = {
    ...sectionForm,
    knowledgeIds: stringifyKnowledgeIds(sectionForm.knowledgeIds),
    chartLevel: sectionForm.chartLevel || currentNode.chartLevel || 'NONE',
    tableLevel: sectionForm.tableLevel || currentNode.tableLevel || 'NONE',
    imageLevel: sectionForm.imageLevel || currentNode.imageLevel || 'NONE'
  }
  const isCurrentProject = () => String(selectedProject.value?.id || '') === String(projectId)
  sectionGenerating.value = true
  let timingStarted = false
  try {
    await loadGlobalAiRunningTask()
    if (!isCurrentProject()) return
    if (hasOtherAiTaskRunning.value) {
      ElMessage.warning('已有其他AI生成任务正在执行，请等待完成后再操作')
      return
    }
    beginTechnicalGenerationTiming(projectId, 'GENERATE_SECTION', { taskId: nodeId, status: 'RUNNING' })
    timingStarted = true
    sectionStreamingText.value = ''
    await streamBidProjectTechnicalSection(projectId, nodeId, payload, {
      onMessage(chunk) {
        if (isCurrentProject()) sectionStreamingText.value += chunk
      }
    })
    if (!isCurrentProject()) return
    await loadTechnicalSolution()
    if (!isCurrentProject()) return
    await refreshWorkflow()
    if (!isCurrentProject()) return
    const latest = findTechnicalOutlineNodeById(technicalOutlines.value, nodeId)
    if (!latest || !isTechnicalLeafDone(latest)) {
      throw new Error(normalizeStreamErrorMessage(latest?.errorMessage || '本章生成未完成，请刷新状态后查看失败原因'))
    }
    selectedTechnicalLeaf.value = latest
    if (preservedImageMarkers.length) {
      await restoreTechnicalImagesIfNeeded(nodeId, preservedImageMarkers)
    }
    if (!isCurrentProject()) return
    technicalStep.value = Math.max(technicalStep.value, 5)
    finishTechnicalGenerationTiming({ projectId, taskId: nodeId, taskType: 'GENERATE_SECTION', status: 'SUCCESS' })
    ElMessage.success(`本段生成完成，用时 ${technicalGenerationElapsedText.value}`)
  } catch (e) {
    if (timingStarted) {
      finishTechnicalGenerationTiming({ projectId, taskId: nodeId, taskType: 'GENERATE_SECTION', status: 'FAILED' })
    }
    notifyRequestError(e, '本章生成失败，请稍后重试')
  } finally {
    if (timingStarted && isGenerationTimingActiveStatus(technicalGenerationTiming.status)) {
      finishTechnicalGenerationTiming({ projectId, taskId: nodeId, taskType: 'GENERATE_SECTION', status: 'FAILED' })
    }
    sectionGenerating.value = false
  }
}

function startPolling() {
  poller.value?.stop()
  poller.value = createSerialPoller(async () => {
    if (!selectedProject.value?.id) return true
    const hasParsing = projects.value.some((item) => ['PARSING', 'EXTRACTING'].includes(String(item.parseStatus || '').toUpperCase())) || isParseRunning.value
    if (!hasParsing) return true
    const beforeSuccess = isParseSuccess.value
    await selectProject(selectedProject.value.id, false)
    await loadProjects(selectedProject.value.id)
    if (!beforeSuccess && isParseSuccess.value) {
      autoFillTechnicalRequirementAfterParse(true)
    } else {
      autoFillTechnicalRequirementAfterParse(false)
    }
    return true
  }, {
    interval: 5000,
    maxBackoff: 20000,
    immediate: false,
    onError() {
      // 解析状态查询异常自动退避。
    }
  })
  poller.value.start()
}

function isOutlineGenerated(node) {
  return isTechnicalLeafDone(node)
}

function isOutlineFailed(node) {
  const status = String(node?.contentStatus || node?.section?.generateStatus || '').toUpperCase()
  return status === 'FAILED'
}

function isTechnicalLeafRetryable(node) {
  if (!node || isTechnicalLeafDone(node)) return false
  // 失败数量只统计明确失败的章节；排队、未开始和中断残留由“继续生成”处理。
  const status = String(node?.contentStatus || node?.section?.generateStatus || '').toUpperCase()
  return status === 'FAILED'
}

function outlineActualWordCount(node) {
  return Number(node?.actualWordCount || node?.section?.actualWordCount || 0)
}

function outlineTargetWordCount(node) {
  return Number(node?.targetWordCount || node?.wordCount || node?.section?.targetWordCount || 0)
}

function technicalWordHealthClass(node) {
  if (!node || !isOutlineGenerated(node)) return ''
  const actual = Number(outlineActualWordCount(node) || 0)
  const target = Number(outlineTargetWordCount(node) || 0)
  if (!actual || !target) return ''
  const ratio = actual / target
  if (ratio < 0.7) return 'too-short'
  if (ratio > 1.35) return 'too-long'
  return 'normal'
}

function technicalWordHealthLabel(node) {
  const cls = technicalWordHealthClass(node)
  if (cls === 'too-short') return '偏短'
  if (cls === 'too-long') return '偏长'
  if (cls === 'normal') return '字数正常'
  return ''
}

function technicalWordHealthType(node) {
  const cls = technicalWordHealthClass(node)
  if (cls === 'too-short' || cls === 'too-long') return 'warning'
  if (cls === 'normal') return 'success'
  return 'info'
}

  return {
    bodyEntryProjectId, bodyEntryState, loadBodyEntry,
    router, auth, keyword, projectLoading, projectAppendLoading, projects, selectedProject, projectListScrollbar,
    projectPager, expandedProjectId, workflow, activeDoc, uploadFiles, uploadRef, technicalTenderInputRef, technicalTenderUploading,
    readTenderLoading, autoFillLoading, bidDocumentLoading, bidDocumentFilling, bidDocumentSaving, bidDocumentReviewSaving, bidDocumentExporting, bidDocumentDraft,
    bidDocumentValidationVisible, bidDocumentValidationResult, bidDocumentValidationBlockers, bidDocumentValidationWarnings, continueBidDocumentWordExport,
    bidDocumentReviewForm, bidDocumentDetail, companyMaterialOptions, companyMaterialDialog, tenderAnalysisDialog, tenderAnalysis, tenderAnalysisKnowledgeIds, enterpriseOptions,
    ownerUserOptions, enterpriseLoading, enterpriseKeywordTimer, timer, poller, technicalOutlinePoller, technicalOutlinePendingProjectId, technicalTaskPoller,
    technicalTaskPending, technicalTaskPollingBusy, technicalTaskPollErrorCount, technicalTaskPollTick, technicalTaskLastFinishedNodes, technicalTaskLastDetailRefreshAt, technicalTaskCanceling, technicalTaskTerminalNotifiedIds,
    globalAiRunningTask, globalAiTaskPoller, GLOBAL_AI_TASK_POLL_INTERVAL_MS, GLOBAL_AI_TASK_MIN_INTERVAL_MS, TECHNICAL_TASK_POLL_INTERVAL_MS, TECHNICAL_OUTLINE_POLL_INTERVAL_MS, globalAiRunningTaskPromise, lastGlobalAiRunningTaskAt,
    technicalSolutionRequestPromise, technicalSolutionRequestProjectId, workflowRefreshPromise, workflowRefreshProjectId, technicalOutlinePollingBusy, technicalOutlinePollErrorCount, technicalSolutionLoadErrorCount, TECH_OUTLINE_PENDING_KEY,
    TECH_TASK_PENDING_KEY, TECH_GENERATION_TIMING_KEY, technicalGenerationClock, technicalGenerationTiming, lastAutoExtractParseKey, wordPresetVisible, wordPresetSaving, wordPresetNextAction, fullGenerating, exportingWord, wordPreset,
    wordPresetSelectionValid, selectedTechnicalLeaf, technicalAutoPreviewFollow, technicalManualSelectedLeafId, technicalEditMode, technicalEditTab, technicalDeleteIds, technicalAddNodeVisible,
    technicalAddBaseNode, technicalAddNodeForm, technicalOverallWritingRequirement, technicalStreamingOutlineId, technicalSectionContentEditMode, technicalSectionContentDraft, technicalSectionContentSaving, technicalSectionEditorRef,
    imagePickerVisible, sectionNode, sectionDialogVisible, sectionGenerating, sectionOptimizing, sectionOptimizingNodeId, sectionStreamingText, technicalShortenDialogVisible,
    technicalShortenTargetMode, technicalShortenCustomWordCount, technicalShortenPresetOptions, wordOptions, technicalAllWordCount, technicalAllWordUpdating, technicalEditableLeafCount, sectionForm, DEFAULT_BLIND_BID_REQUIREMENT, fullGenerateForm, fullGenerateSettingVisible,
    fullGenerateAction, knowledgeSelectorVisible, knowledgeLoading, knowledgeKeyword, knowledgeBaseList, tempSelectedKnowledgeIds, knowledgeSelectorTarget, selectedKnowledgeBaseCache,
    selectedKnowledgeBases, selectedSectionKnowledgeBases, selectedTenderAnalysisKnowledgeBases, technicalVersionDialogVisible, technicalVersionLoading, technicalVersionRestoring, technicalVersionList, selectedTechnicalVersion,
    selectedTechnicalVersionSnapshot, technicalRequirementExtractVisible, technicalRequirementExtractLoading, technicalRequirementExtractRebuilding, technicalRequirementOutlineSyncing, technicalRequirementExtract, technicalExtractSummaryDialogVisible, technicalExtractSummarySaving,
    technicalScoreItemDialogVisible, technicalScoreItemSaving, technicalScoreItemEditingId, technicalRequirementItemDialogVisible, technicalRequirementItemSaving, technicalRequirementItemEditingId, technicalExtractSummaryForm, technicalScoreItemForm,
    technicalRequirementItemForm, technicalQualityCheckVisible, technicalQualityCheckLoading, technicalQualityCheckData, technicalWordCountVisible, technicalWordCountLoading, technicalWordCountStats, technicalDuplicateCheckData,
    technicalDuplicateCompressing, technicalReviewVisible, technicalReviewLoading, technicalConsistencyPackage, technicalReviewResult, technicalRequirementExtractTimer, requirementTypeOptions, riskLevelOptions,
    createDialog, enterpriseBindDialog, techSteps, aiLevels, aiModels, aiModelsLoading, providerName, aiModelLabel, technicalSubTypeMap, technicalStep, technicalMode, technicalGeneratingOutline, technicalSolution,
    technicalOutlines, isCurrentTechnicalOutlineGenerating, technicalForm, technicalSubTypes, applyTechnicalTargetPages, resetTechnicalWorkspace, resetBidDocumentWorkspace, workflowDocuments, parseReportText,
    parseProgress, hasTenderFile, tenderFileDisplayName, isParseRunning, isParseSuccess, parseStatusLabel, isPlatformUser, hasCompanyMaterial,
    bidDocumentContent, bidDocAnalysis, bidDocumentStatusLabel, canFillBidDocument, technicalOutlineLeafCount, technicalLeafNodes, technicalFinishedLeafCount, technicalRetryableLeafNodes,
    technicalRetryableLeafCount, canRetryTechnicalFailedSections, technicalGeneratePercent, technicalTargetWordCount, technicalHasFlexibleWordCount, technicalActualWordCount, estimatePageCount, technicalTargetPageCount, technicalActualPageCount,
    showTechnicalStats, technicalWorkflowState, technicalActiveStep, technicalWorkflowStatusText, technicalWorkflowAlertData, technicalGeneratedView, selectedTechnicalLeafContent, technicalSectionContentDirty,
    technicalSectionEditorWordCount, selectedTechnicalLeafDisplayContent, canEditTechnicalOutline, canCopyTechnicalSection, canEditTechnicalSectionContent, canInsertTechnicalImage, canOptimizeTechnicalSection, canGenerateTechnicalContent,
    canRewriteTechnicalAll, canExportTechnicalWord, isGlobalAiTaskRunning, isGlobalAiTaskForCurrentTechnicalSolution, technicalRunningTask, technicalRunningTaskStatus, isTechnicalTaskWaiting, isTechnicalTaskRunning,
    isTechnicalRunningByBackend, hasOtherAiTaskRunning, isTechnicalRewriteRunning, technicalRunningTaskTypeLabel, technicalRunningTaskProgress, technicalRunningTaskMessage, technicalRunningTaskTip,
    technicalGenerationTimingVisible, technicalGenerationTimingActive, isCurrentTechnicalContentTimingActive, technicalGenerationElapsedMs, technicalGenerationElapsedText, technicalGenerationTimingLabel, technicalGenerationTimingStatusText, isTechnicalBusy,
    projectNoMore, technicalGenerateButtonText, technicalRequirementExtractEmptyDescription, technicalRequirementTypeCountTags, technicalRequirementSummaryItems, technicalQualityItems, technicalQualityStatCards, currentTechnicalSolutionId,
    normalizeRequirementExtractPayload, normalizeQualityCheckPayload, openTechnicalRequirementExtractDrawer, loadTechnicalRequirementExtract, startTechnicalRequirementExtractPolling, onRebuildTechnicalRequirementExtract, onSyncTechnicalRequirementExtractToOutline, openTechnicalExtractSummaryDialog,
    onSaveTechnicalExtractSummary, openTechnicalScoreItemDialog, nextTechnicalScoreItemSortNo, onSaveTechnicalScoreItem, onDeleteTechnicalScoreItem, openTechnicalRequirementItemDialog, nextTechnicalRequirementItemSortNo, onSaveTechnicalRequirementItem,
    onDeleteTechnicalRequirementItem, openTechnicalQualityCheckDrawer, loadTechnicalQualityCheck, openTechnicalWordCountDrawer, loadTechnicalWordCountStats, onCompressTechnicalDuplicates, openTechnicalReviewDrawer, runTechnicalAiReviewNow,
    safePercent, qualityLevelTagType, qualityProgressStatus, issueSeverityTagType, qualityRowClassName, wordStatusTagType, requirementTypeLabel, requirementTypeTagType,
    handleBidProjectVisibilityChange, startGlobalAiTaskPolling, loadGlobalAiRunningTask, technicalDisplayStatus, patchSelectedProjectTechnicalStatus, buildWorkflowDocuments, defaultDocuments, doc,
    statusLabel, statusType, statusDotClass, projectStatusSummary, onKeywordInput, loadProjects, onProjectListScroll, selectProject,
    isProjectExpanded, toggleProjectFold, refreshWorkflow, defaultTenderAnalysisKnowledgeIds, openTenderAnalysisDialog, runProjectTenderAnalysis, openCreateProject, loadCreateEnterprises,
    remoteSearchCreateEnterprises, onCreateEnterpriseVisibleChange, onCreateEnterpriseChange, closeCreateDialog, resetUploadFile, onTenderFileChange, onTenderFileExceed, onTenderFileRemove,
    uploadTenderOnly, triggerTechnicalTenderUpload, onTechnicalTenderFileChange, startReadTenderForSelected, startReadTenderFromTechnical, autoFillProjectBasicInfo, openDocument, openDocumentByType,
    confirmDeleteProject, loadBidDocumentDetail, refreshBidDocument, openCompanyMaterialSelector, openEnterpriseBindDialog, confirmEnterpriseBind, confirmCompanyMaterialBind, unbindSelectedCompanyMaterial, smartFillBidDocument, saveBidDocumentDraft,
    hydrateBidDocumentReviewForm, bidDocumentReviewStatusText, saveBidDocumentReview, exportBidDocumentWordFile, exportBidDocumentMarkdownFile, materialTypeLabel, loadTechnicalSolution, hydrateTechnicalOutlinesFromSolution,
    mapSolutionOutlineNode, syncTechnicalOutlineTree, technicalOutlineTreeSignature, reconcileTechnicalOutlineArray, reconcileTechnicalOutlineNode, normalizeAiLevel, requireSelectedTechnicalAiLevel, hydrateTechnicalSolutionForm,
    extractTechnicalRequirement, autoFillTechnicalRequirementAfterParse, generateTechnicalOutline, normalizeId, uniqueIds, normalizeKnowledgeIds, parseKnowledgeIds, stringifyKnowledgeIds,
    buildSelectedKnowledgeBases, collectTechnicalFullGenerateKnowledgeIds, getCurrentKnowledgeIdsByTarget, setCurrentKnowledgeIdsByTarget, goKnowledgeBasePage, openKnowledgeSelector, loadKnowledgeBases, confirmKnowledgeSelection,
    removeSelectedKnowledgeBase, openWordPresetDialog, technicalNeedsWordPreset, technicalNeedsWordPresetForAction, resetWordPresetSelection, setWordPreset, buildSectionWordPresetAction, isSectionWordPresetAction,
    parseSectionWordPresetAction, applyTechnicalWordPreset, handleFullGenerateBlindChange, resetFullGenerateBlindSetting, openTechnicalFullGenerateDialog, confirmTechnicalFullGenerate, fullGeneratePreferenceText, mergePreferenceIntoRequirement,
    applyTechnicalFullGeneratePreferences, startTechnicalFullGenerate, markTechnicalTaskPending, clearTechnicalTaskPending, restoreTechnicalTaskPending, startTechnicalTaskPolling, technicalTaskTypeLabel, safeTechnicalTaskMessage,
    cancelCurrentTechnicalTask, pollTechnicalGenerationTask, notifyTechnicalTaskTerminal, technicalLeafTitle, briefTechnicalNodeList, buildTechnicalExportWarnings, confirmTechnicalExportBeforeDownload, notifyTechnicalWordExportSuccess,
    chooseExportFormat, escapeHtml, internalInfoHtml, showTechnicalWordCountCheck, showTechnicalQualityCheck, showTechnicalDuplicateCheck, reviewTechnicalByAi, exportTechnical,
    waitTechnicalExportTask, sleep, isGenerationTimingActiveStatus, parseGenerationTimestamp, formatGenerationDuration, persistTechnicalGenerationTiming, restoreTechnicalGenerationTiming, beginTechnicalGenerationTiming, ensureTechnicalGenerationTiming,
    syncTechnicalGenerationTimingFromTask, finishTechnicalGenerationTiming, finishTechnicalGenerationTimingFromTask, syncTechnicalGenerationStateFromSolution, markTechnicalOutlinePending, clearTechnicalOutlinePending, restoreTechnicalOutlinePending, startTechnicalOutlinePolling, isTechnicalOutlineGeneratingStatus, technicalOutlineFailureMessage,
    technicalOutlinesNeedWordPreset, checkTechnicalOutlineReady, getTechnicalOutlinesFromSolution, flattenTechnicalLeaves, isTechnicalNodeOptimizing, isTechnicalLeafDone, technicalNodeStatusLabel, technicalNodeStatusType,
    getTechnicalLeafContent, contentSignature, setTechnicalLeafContentLocal, markTechnicalManualSelection, clearTechnicalManualSelection, selectTechnicalLeaf, syncSelectedTechnicalLeaf, syncTechnicalOverallRequirement,
    toggleTechnicalEditMode, reloadTechnicalAfterOutlineEdit, onTechnicalNodeWordChange, onTechnicalBatchWord, onTechnicalAllBatchWord, onSaveTechnicalOverallRequirement, streamTechnicalOverallDirection, onTechnicalAiWriteDirection, onTechnicalSaveWritingConfig,
    openTechnicalAddNodeDialog, onTechnicalAddNode, onTechnicalDeleteNodes, onTechnicalMoveNode, normalizeSectionContent, startEditTechnicalSectionContent, confirmDiscardTechnicalSectionContentChanges, cancelEditTechnicalSectionContent,
    copyTechnicalSectionContent, fallbackCopyText, SECTION_OPTIMIZE_REQUIREMENT_MARKER, sectionStoredWritingRequirement, sectionOptimizeInstruction, sectionOptimizeWritingRequirement, sectionOptimizeTargetWordCount, optimizeActionLabel,
    maxAcceptableFrontendWords, openTechnicalShortenDialog, confirmTechnicalShortenSection, optimizeTechnicalSection, countTextWords, formatDateTime, parseVersionSnapshot, currentTechnicalSectionWordCount,
    openTechnicalVersionDialog, selectTechnicalVersion, onRestoreTechnicalVersion, onRestoreTechnicalVersionSection, openTechnicalImagePicker, insertTechnicalImage, buildImageMarker, buildTechnicalImageMarker,
    sanitizeImageCaption, normalizeImageWidth, normalizeImageAlign, parseTechnicalImageMarker, findTechnicalImageLineIndex, applyTechnicalImageMarkerChange, collectTechnicalImageMarkers, mergePreservedTechnicalImages,
    restoreTechnicalImagesIfNeeded, focusTechnicalSectionEditor, updateTechnicalImageWidth, updateTechnicalImageAlign, editTechnicalImageCaption, deleteTechnicalImageReference, saveTechnicalSectionContent, selectFirstGeneratedTechnicalLeaf,
    selectLatestTechnicalPreviewLeaf, findTechnicalOutlineNodeById, openTechnicalSectionDialog, generateTechnicalSection, startPolling, isOutlineGenerated, isOutlineFailed, isTechnicalLeafRetryable,
    outlineActualWordCount, outlineTargetWordCount, technicalWordHealthClass, technicalWordHealthLabel, technicalWordHealthType
  }
}
