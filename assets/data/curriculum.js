/* 法研 · 法学考研知识体系
 * 课程总纲：五大学科 / 21 个章节 / 113 个核心考点
 * 该文件只定义「骨架与元数据」，正文内容位于各分册文件中，便于维护与校验。
 */
(function () {
  const F = (window.FAYAN = window.FAYAN || {});

  F.SUBJECTS = [
    {
      id: 'criminal',
      name: '刑法学',
      short: '刑',
      char: '刑',
      part: '专业基础课',
      weight: 75,
      colorVar: '--s-criminal',
      tagline: '犯罪论 · 刑罚论 · 分则',
      intro: '以犯罪构成与刑罚制度为骨架，分则罪名聚焦人身、财产、职务与公共安全。案例分析题的主战场，重理解与体系化表达。',
      chapters: [
        { name: '刑法总论', short: '刑法总论', desc: '刑法概说、效力、犯罪构成与排除犯罪事由' },
        { name: '犯罪形态', short: '犯罪形态', desc: '正当防卫、紧急避险、停止形态、共同犯罪与罪数' },
        { name: '刑罚论', short: '刑罚论', desc: '刑罚体系、量刑、数罪并罚与行刑制度' },
        { name: '分则重点罪名', short: '分则罪名', desc: '各论概述、人身、财产、职务、公共安全、秩序与军职犯罪' }
      ]
    },
    {
      id: 'civil',
      name: '民法学',
      short: '民',
      char: '民',
      part: '专业基础课',
      weight: 75,
      colorVar: '--s-civil',
      tagline: '总则 · 物权 · 合同 · 侵权 · 知识产权',
      intro: '以《民法典》为主线，从民事法律关系出发，贯通物权变动、合同效力、违约责任与侵权救济，并覆盖知识产权基础。重体系感与请求权基础。',
      chapters: [
        { name: '民法总则', short: '民法总则', desc: '基本原则、主体、法律行为、代理与时效' },
        { name: '物权', short: '物权', desc: '物权变动、所有权、用益物权与担保物权' },
        { name: '合同与债', short: '合同与债', desc: '订立、效力、履行、违约与典型合同' },
        { name: '人身与责任', short: '人身责任', desc: '人格权、婚姻家庭、继承与侵权责任' },
        { name: '知识产权', short: '知识产权', desc: '著作权、专利权、商标权与知识产权保护' }
      ]
    },
    {
      id: 'jurisprudence',
      name: '法理学',
      short: '理',
      char: '理',
      part: '综合课',
      weight: 60,
      colorVar: '--s-jurisprudence',
      tagline: '本体 · 运行 · 法治 · 演进',
      intro: '综合课中理论性最强的一科。以法的本体与运行论为骨架，连接法治中国、法与社会等论述题高频主题，重概念准确与层次表达。',
      chapters: [
        { name: '法的本体', short: '法的本体', desc: '概念、价值、要素、体系、关系与责任' },
        { name: '法的运行', short: '法的运行', desc: '效力、渊源、解释、推理、职业方法与法治环节' },
        { name: '法治与社会', short: '法治与社会', desc: '法治中国、法与社会及法的作用' },
        { name: '法的演进与比较', short: '演进与比较', desc: '起源、法系、法律移植与全球化' }
      ]
    },
    {
      id: 'constitution',
      name: '宪法学',
      short: '宪',
      char: '宪',
      part: '综合课',
      weight: 50,
      colorVar: '--s-constitution',
      tagline: '总论 · 制度 · 权利 · 机构',
      intro: '紧扣宪法文本与制度逻辑。基本权利、国家机构与合宪性审查是主观题重点，记忆要精准，论述要有规范依据。',
      chapters: [
        { name: '宪法总论', short: '宪法总论', desc: '概念、原则、历史、制定修改、效力、国体政体与国家结构' },
        { name: '国家基本制度', short: '基本制度', desc: '选举、国家标志、民族区域自治、特别行政区与基层自治' },
        { name: '公民基本权利', short: '基本权利', desc: '权利体系、人身自由、政治权利与社会经济权利' },
        { name: '国家机构与宪法监督', short: '国家机构', desc: '权力机关、行政机关、司法机关与合宪性审查' }
      ]
    },
    {
      id: 'legal-history',
      name: '中国法制史',
      short: '史',
      char: '史',
      part: '综合课',
      weight: 40,
      colorVar: '--s-history',
      tagline: '先秦 · 汉唐 · 明清 · 近现代',
      intro: '以朝代为主线，抓“第一部、第一次、制度变迁”等高频考点。用时间轴与对比表记忆，注意制度背后的礼法关系与中央集权逻辑。',
      chapters: [
        { name: '先秦至秦汉', short: '先秦秦汉', desc: '夏商西周、春秋战国、秦与汉' },
        { name: '魏晋至隋唐', short: '魏晋隋唐', desc: '魏晋南北朝、隋代与唐代法制' },
        { name: '宋元明清', short: '宋元明清', desc: '宋、元、明、清与清末修律' },
        { name: '近现代法制', short: '近现代', desc: '南京临时政府、北洋、南京国民政府与革命根据地' }
      ]
    }
  ];

  const T = (subject, chapter, id, title, importance, frequency) => ({
    id,
    subject,
    chapter,
    title,
    importance,
    frequency
  });

  F.TOPIC_META = [
    /* ── 刑法学 · 25 ── */
    T('criminal', '刑法总论', 'crim-01', '刑法概说与基本原则', 3, '高频'),
    T('criminal', '刑法总论', 'crim-02', '刑法的空间效力与时间效力', 2, '高频'),
    T('criminal', '刑法总论', 'crim-03', '犯罪概念与犯罪构成', 3, '高频'),
    T('criminal', '刑法总论', 'crim-04', '犯罪客观方面：危害行为、结果与因果关系', 3, '高频'),
    T('criminal', '刑法总论', 'crim-05', '犯罪主体：刑事责任年龄、责任能力与单位犯罪', 3, '高频'),
    T('criminal', '刑法总论', 'crim-06', '犯罪主观方面：故意、过失与认识错误', 3, '高频'),
    T('criminal', '犯罪形态', 'crim-07', '正当防卫', 3, '高频'),
    T('criminal', '犯罪形态', 'crim-08', '紧急避险', 2, '高频'),
    T('criminal', '犯罪形态', 'crim-09', '故意犯罪的停止形态', 3, '高频'),
    T('criminal', '犯罪形态', 'crim-10', '共同犯罪', 3, '高频'),
    T('criminal', '犯罪形态', 'crim-11', '罪数形态', 3, '高频'),
    T('criminal', '刑罚论', 'crim-12', '刑罚体系：主刑与附加刑', 2, '中频'),
    T('criminal', '刑罚论', 'crim-13', '量刑制度：累犯、自首与立功', 3, '高频'),
    T('criminal', '刑罚论', 'crim-14', '数罪并罚', 2, '高频'),
    T('criminal', '刑罚论', 'crim-15', '缓刑、减刑与假释', 2, '中频'),
    T('criminal', '刑罚论', 'crim-16', '追诉时效', 1, '低频'),
    T('criminal', '分则重点罪名', 'crim-17', '侵犯人身权利罪', 3, '高频'),
    T('criminal', '分则重点罪名', 'crim-18', '侵犯财产罪', 3, '高频'),
    T('criminal', '分则重点罪名', 'crim-19', '贪污贿赂罪', 3, '高频'),
    T('criminal', '分则重点罪名', 'crim-20', '危害公共安全罪', 2, '高频'),
    T('criminal', '分则重点罪名', 'crim-21', '破坏社会主义市场经济秩序罪', 2, '中频'),
    T('criminal', '分则重点罪名', 'crim-22', '妨害社会管理秩序罪', 2, '中频'),
    T('criminal', '分则重点罪名', 'crim-23', '渎职罪与危害国家安全罪', 1, '低频'),
    T('criminal', '分则重点罪名', 'crim-24', '刑法各论概述：罪状、罪名与法定刑', 1, '低频'),
    T('criminal', '分则重点罪名', 'crim-25', '军人违反职责罪', 1, '低频'),

    /* ── 民法学 · 30 ── */
    T('civil', '民法总则', 'civ-01', '民法基本原则', 3, '高频'),
    T('civil', '民法总则', 'civ-02', '民事法律关系与民事权利', 3, '高频'),
    T('civil', '民法总则', 'civ-03', '自然人', 3, '高频'),
    T('civil', '民法总则', 'civ-04', '法人与非法人组织', 2, '中频'),
    T('civil', '民法总则', 'civ-05', '民事法律行为', 3, '高频'),
    T('civil', '民法总则', 'civ-06', '民事法律行为的效力瑕疵', 3, '高频'),
    T('civil', '民法总则', 'civ-07', '代理', 3, '高频'),
    T('civil', '民法总则', 'civ-08', '诉讼时效与期间', 3, '高频'),
    T('civil', '物权', 'civ-09', '物权总论与物权变动', 3, '高频'),
    T('civil', '物权', 'civ-10', '善意取得与无权处分', 3, '高频'),
    T('civil', '物权', 'civ-11', '所有权与共有', 2, '高频'),
    T('civil', '物权', 'civ-12', '用益物权与居住权', 2, '中频'),
    T('civil', '物权', 'civ-13', '担保物权', 3, '高频'),
    T('civil', '物权', 'civ-14', '占有', 1, '低频'),
    T('civil', '合同与债', 'civ-15', '合同订立与格式条款', 3, '高频'),
    T('civil', '合同与债', 'civ-16', '合同效力与缔约过失', 2, '高频'),
    T('civil', '合同与债', 'civ-17', '合同履行与保全', 3, '高频'),
    T('civil', '合同与债', 'civ-18', '合同变更、转让与终止', 2, '中频'),
    T('civil', '合同与债', 'civ-19', '违约责任', 3, '高频'),
    T('civil', '合同与债', 'civ-20', '典型合同（买卖、租赁、借款、保证）', 2, '高频'),
    T('civil', '合同与债', 'civ-21', '无因管理与不当得利', 1, '中频'),
    T('civil', '人身与责任', 'civ-22', '人格权与个人信息保护', 3, '高频'),
    T('civil', '人身与责任', 'civ-23', '婚姻家庭', 2, '高频'),
    T('civil', '人身与责任', 'civ-24', '法定继承与遗产处理', 3, '高频'),
    T('civil', '人身与责任', 'civ-25', '遗嘱继承与遗赠', 2, '中频'),
    T('civil', '人身与责任', 'civ-26', '侵权责任一般规则', 3, '高频'),
    T('civil', '人身与责任', 'civ-27', '特殊侵权责任（产品、机动车、医疗等）', 3, '高频'),
    T('civil', '人身与责任', 'civ-28', '特殊侵权责任（高度危险、动物、建筑物、网络等）', 2, '高频'),
    T('civil', '知识产权', 'civ-29', '知识产权概述与著作权', 2, '高频'),
    T('civil', '知识产权', 'civ-30', '专利权与商标权', 2, '中频'),

    /* ── 法理学 · 21 ── */
    T('jurisprudence', '法的本体', 'juri-01', '法的概念、本质与特征', 3, '高频'),
    T('jurisprudence', '法的本体', 'juri-02', '法的价值与价值冲突', 3, '高频'),
    T('jurisprudence', '法的本体', 'juri-03', '法的要素：规则、原则与概念', 3, '高频'),
    T('jurisprudence', '法的本体', 'juri-04', '法律规则的逻辑结构', 2, '中频'),
    T('jurisprudence', '法的本体', 'juri-05', '法律关系', 3, '高频'),
    T('jurisprudence', '法的本体', 'juri-06', '法律责任', 3, '高频'),
    T('jurisprudence', '法的本体', 'juri-21', '法律体系与法律部门', 2, '中频'),
    T('jurisprudence', '法的运行', 'juri-07', '法的效力', 2, '高频'),
    T('jurisprudence', '法的运行', 'juri-08', '法的渊源与分类', 2, '中频'),
    T('jurisprudence', '法的运行', 'juri-09', '法律解释', 3, '高频'),
    T('jurisprudence', '法的运行', 'juri-10', '法律推理', 2, '中频'),
    T('jurisprudence', '法的运行', 'juri-11', '立法、执法与司法', 3, '高频'),
    T('jurisprudence', '法的运行', 'juri-12', '守法与法律监督', 2, '中频'),
    T('jurisprudence', '法的运行', 'juri-20', '法律职业与法律方法', 2, '高频'),
    T('jurisprudence', '法治与社会', 'juri-13', '法治与依法治国', 3, '高频'),
    T('jurisprudence', '法治与社会', 'juri-14', '全面依法治国的基本格局', 3, '高频'),
    T('jurisprudence', '法治与社会', 'juri-15', '法与社会', 2, '高频'),
    T('jurisprudence', '法治与社会', 'juri-16', '法的作用与局限性', 2, '中频'),
    T('jurisprudence', '法的演进与比较', 'juri-17', '法的起源与历史类型', 2, '中频'),
    T('jurisprudence', '法的演进与比较', 'juri-18', '法系与法律传统', 2, '高频'),
    T('jurisprudence', '法的演进与比较', 'juri-19', '法律移植、继承与全球化', 1, '低频'),

    /* ── 宪法学 · 20 ── */
    T('constitution', '宪法总论', 'const-01', '宪法的概念与特征', 3, '高频'),
    T('constitution', '宪法总论', 'const-02', '宪法的基本原则', 3, '高频'),
    T('constitution', '宪法总论', 'const-03', '宪法的历史发展与现行宪法', 2, '中频'),
    T('constitution', '宪法总论', 'const-04', '国家性质与政权组织形式', 3, '高频'),
    T('constitution', '宪法总论', 'const-05', '国家结构形式', 3, '高频'),
    T('constitution', '宪法总论', 'const-19', '宪法的制定、修改与效力', 2, '高频'),
    T('constitution', '宪法总论', 'const-20', '宪法指导思想', 2, '中频'),
    T('constitution', '国家基本制度', 'const-06', '选举制度', 2, '高频'),
    T('constitution', '国家基本制度', 'const-07', '民族区域自治制度', 2, '中频'),
    T('constitution', '国家基本制度', 'const-08', '特别行政区制度', 2, '中频'),
    T('constitution', '国家基本制度', 'const-09', '基层群众自治制度', 1, '低频'),
    T('constitution', '国家基本制度', 'const-18', '国家标志', 1, '低频'),
    T('constitution', '公民基本权利', 'const-10', '公民基本权利与义务概述', 3, '高频'),
    T('constitution', '公民基本权利', 'const-11', '人身自由与人格尊严', 3, '高频'),
    T('constitution', '公民基本权利', 'const-12', '政治权利与言论自由', 2, '高频'),
    T('constitution', '公民基本权利', 'const-13', '社会经济文化权利与监督权', 2, '中频'),
    T('constitution', '国家机构与宪法监督', 'const-14', '全国人大及其常委会', 3, '高频'),
    T('constitution', '国家机构与宪法监督', 'const-15', '国家主席、国务院与监察委员会', 3, '高频'),
    T('constitution', '国家机构与宪法监督', 'const-16', '人民法院与人民检察院', 2, '高频'),
    T('constitution', '国家机构与宪法监督', 'const-17', '宪法解释、合宪性审查与宪法宣誓', 3, '高频'),

    /* ── 中国法制史 · 17 ── */
    T('legal-history', '先秦至秦汉', 'hist-01', '夏商西周法制', 2, '中频'),
    T('legal-history', '先秦至秦汉', 'hist-02', '春秋战国法律变革', 3, '高频'),
    T('legal-history', '先秦至秦汉', 'hist-03', '秦代法制', 2, '高频'),
    T('legal-history', '先秦至秦汉', 'hist-04', '汉代法制', 3, '高频'),
    T('legal-history', '魏晋至隋唐', 'hist-05', '魏晋南北朝法制', 2, '中频'),
    T('legal-history', '魏晋至隋唐', 'hist-06', '隋代法制', 1, '低频'),
    T('legal-history', '魏晋至隋唐', 'hist-07', '唐代法制', 3, '高频'),
    T('legal-history', '魏晋至隋唐', 'hist-08', '唐律的特点与中华法系', 2, '高频'),
    T('legal-history', '宋元明清', 'hist-09', '宋代法制', 2, '高频'),
    T('legal-history', '宋元明清', 'hist-10', '元代法制', 1, '低频'),
    T('legal-history', '宋元明清', 'hist-11', '明代法制', 2, '高频'),
    T('legal-history', '宋元明清', 'hist-12', '清代法制', 2, '中频'),
    T('legal-history', '宋元明清', 'hist-13', '清末修律', 3, '高频'),
    T('legal-history', '近现代法制', 'hist-14', '南京临时政府法制', 2, '高频'),
    T('legal-history', '近现代法制', 'hist-15', '北洋政府法制', 1, '中频'),
    T('legal-history', '近现代法制', 'hist-16', '南京国民政府法制', 2, '中频'),
    T('legal-history', '近现代法制', 'hist-17', '革命根据地法制', 2, '中频')
  ];

  /* 学科之间的“桥”：用于知识图谱总览中的轻量关联，不参与考点正文 */
  F.SUBJECT_BRIDGES = [
    { from: 'criminal', to: 'jurisprudence', label: '罪刑法定' },
    { from: 'civil', to: 'jurisprudence', label: '私法自治' },
    { from: 'constitution', to: 'jurisprudence', label: '权利保障' },
    { from: 'legal-history', to: 'jurisprudence', label: '礼法传统' },
    { from: 'criminal', to: 'civil', label: '刑民交叉' }
  ];

  /* 考点辅助字段：由骨架自动推导，正文文件无需重复填写 */
  F.QUESTION_TYPES = {
    criminal: ['单选', '多选', '简答', '案例分析'],
    civil: ['单选', '多选', '简答', '案例分析'],
    jurisprudence: ['单选', '多选', '简答', '论述', '材料分析'],
    constitution: ['单选', '多选', '简答', '论述', '材料分析'],
    'legal-history': ['单选', '多选', '简答', '论述']
  };
  F.IMPORTANCE_LABEL = { 3: '核心', 2: '重点', 1: '基础' };
})(window);
