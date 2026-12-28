/* ================= Mavat procedure: official codes, layers and colours =================
   Source: the Planning Administration's Mavat tables, layout of October 2026 (mavat_mavat_2026_layout.pdf on gov.il), and the
   Mavat guidelines (chapter 4.2): PGVUL1 = the plan's true boundary, PCELL + block CELLNO on SCELLNO = land cells, entity layers by name. */
/* land use: s solid, t stripes, l thin lines, c crossing lines; colours; after | the colour of an inner frame */
/* "by another approved plan" and "the plan does not apply here" */
const WIDE_CODES=new Set([995,999]);
const MAVAT_LU={10:'s ffdf7f',20:'s ffff00',60:'s ffbf00',100:'s ff7f00',140:'s ff7f00 |dd0000',145:'s ff7f00 |dd0000',
 150:'c ffdf7f dd3700',160:'s ffdf7f |7fff7f',170:'t ffdf7f 7fff7f',200:'s ff0aff',210:'s 929498',220:'s bf7fff',
 230:'s dd6ddd',240:'s f49ee1 |dd00dd',250:'s dd6ddd |bf7fff',260:'s dd6ddd |989898',280:'s 7f7fff',290:'t dedede 929498',
 300:'t 7fff7f 929498',400:'s dda56d',600:'s ff7f9f',610:'s ff7f9f |7fff7f',620:'s ff7f9f |b9b9b9',630:'s ff7f9f |007fff',
 650:'s 7fff7f',660:'t 7fff7f ffffff',661:'t ffffff bfff00 ffffff 7fff7f',670:'s bfff00',680:'s bfff00 |00dd37',690:'s bfff00 |b82d00',
 700:'c bfff00 00b82d',710:'s 00dd37',711:'s a0b85b',712:'s 397239',713:'s d1ff46',720:'c 8ab85b 00b82d',
 730:'c 8ab85b 000000',740:'s 7fffff',741:'l 00bfff bf00ff',750:'s 7fff7f |dd0037',760:'s ff003f |009425',770:'l 00b800 ffff7f',
 773:'s 00bfff |3986ce',780:'c dda56d 00b82d',800:'s ff003f |767676',810:'l ff003f 989898',820:'s ddc06d',830:'s ff003f',
 835:'t ff003f 83944a',840:'t ff003f bfff00',850:'t ff003f 00dd37',855:'t b9b9b9 00dd37',860:'s 00b88a',861:'c 38a700 ff0000',
 870:'c ff003f 989898',880:'s 767676',890:'l b9b9b9 535353',900:'c b9b9b9 dd3700',902:'s ff003f |b800b8',903:'s ff003f |000000',
 910:'s b9b9b9 |dd0000',920:'s ff003f |944a00',930:'t 767676 ff003f',931:'t 7fffff ff003f',932:'t 003fff ff003f',933:'s 7f7f7f |79aedf',
 935:'s 7fdfff',936:'l 7fdfff ff0000',937:'c 7fdfff ff0000',940:'l ff003f ffff7f',950:'l ffffff 989898',955:'c 7fff7f 0037dd',
 960:'s a7a7ff |b80000',970:'s 7f7fff |7fff7f',971:'s aed8aa',972:'s a9529f |d87059',980:'c ffff00 00b82d',990:'s 94834a',
 994:'s ffffff |071ac4',995:'l ffffff 00a5dd',996:'t 00bfff ffffff',997:'t 7f9fff e54c00 ffffff',999:'s ffffff |006edc',1000:'t b9b9b9 ffdf7f',
 1001:'t b9b9b9 ffdf7f |cc0000',1003:'t ff0aff ffdf7f',1050:'t ffdf7f b9b9b9 ff0aff',1100:'t ffdf7f ff0aff',1200:'t bf7fff ffdf7f',1211:'t dd6ddd ffdf7f',
 1221:'t 7f7fff ffdf7f',1250:'t dda56d ffdf7f',1300:'t dda56d ffdf7f |dd0000',1311:'t ff7f9f ffdf7f',1321:'t ff003f ffdf7f',1350:'c ffdf7f dd3700 |dd3700',
 1352:'t ffdf7f ff7f9f 7fff7f',1410:'t ffdf7f b9b9b9 dda56d',1420:'t ffdf7f b9b9b9 ff7f9f',1430:'t b9b9b9 7f7fff ffdf7f',1440:'t ffdf7f b9b9b9 ff003f',1460:'t ffdf7f b9b9b9 7fffff',
 1470:'t ffdf7f ff7f9f ff0aff',1480:'t ffdf7f ff0aff dda56d',1482:'t ffdf7f ff0aff 7f7fff',1484:'t ffdf7f ff0aff ff003f',1488:'t ffdf7f ff0aff 7fffff',1490:'t ffdf7f ff7f9f 7f7fff',
 1492:'t ffdf7f ff7f9f dda56d',1494:'t ffdf7f ff7f9f ff003f',1500:'t dd6ddd b9b9b9',1502:'t ff0aff b9b9b9',1504:'t 7f7fff b9b9b9',1510:'t ff003f b9b9b9',
 1520:'t bf7fff b9b9b9',1530:'t dd6ddd b9b9b9 |bf7fff',1540:'t dd6ddd b9b9b9 |989898',1550:'t dda56d b9b9b9',1560:'t ff7f9f b9b9b9',1562:'t b9b9b9 ff7f9f ff0aff',
 1563:'t b9b9b9 ff003f ff7f9f',1564:'t ff7f9f b9b9b9 |7fff7f',1565:'t bfff00 b9b9b9 |b82d00',1570:'t dd6ddd b9b9b9 |dd00dd',1572:'t b9b9b9 ff0aff 7f7fff',1574:'t b9b9b9 ff0aff ff003f',
 1576:'t b9b9b9 ff0aff dda56d',1578:'t b9b9b9 ff7f9f dda56d',1579:'t b9b9b9 dda56d ff003f',1580:'t dd6ddd 940094 |989898',1590:'t ff003f ff0aff',1600:'t dda56d ff0aff',
 1602:'t 7f7fff dda56d',1604:'t dda56d ff003f',1610:'t bf7fff dda56d',1620:'t ff7f9f dda56d 940094',1630:'t bf7fff dd6ddd',1640:'t dd6ddd 940094 |dd00dd',
 1650:'t ff7f9f dda56d',1660:'t 7f7fff bfff00',1670:'t dda56d 7fff7f',1680:'t 7f7fff 7fff7f',1681:'t ff7f9f 7fff7f ffffff',1690:'t b80000 7f7fff |7fff7f',
 5707:'c bf8c35 ff3f00'};
const mavatLU=c=>{const r=MAVAT_LU[c];if(!r)return null;const [a,f]=r.split(' |'),[p,...cs]=a.split(' '),h=x=>[0,2,4].map(i=>parseInt(x.slice(i,i+2),16));return {p,c:cs.map(h),f:f?h(f):null}};
/* XPLAN entity code -> layer|colour (ACI)|line weight (1/100 mm)|line type or hatch: angle,spacing[;angle,spacing] in mm on paper */
const MAVAT_ENT={10320:'pteva|104|25|#0,9;90,9',10321:'pgan|7|25|#5,9;95,9',10503:'ptama1_psolet|10|25|',10504:'ptama1_hof|10|25|',10505:'ptama1_muganim|10|25|',
 10507:'ptama1_muganim_g|10|25|',10508:'ptama1_psolet_g|10|25|',20020:'pgan|7|25|#5,9;95,9',20031:'pteva|104|25|#0,9;90,9',20040:'pmitham|251|100|mitham',
 20060:'pmig|160|100|mitham',20070:'p3d|7|200|zir',20080:'pmisover|202|100|over',20090:'pmisunder|202|100|under',20100:'pblnew|252|50|',
 20110:'pbldem|50|200|',20120:'pbldem2|40|200|',20130:'pbldshim|210|200|',20150:'preparcel|140|100|zir',20160:'pdetail|7|25|#0,10;90,10',
 20170:'phashlama|7|25|#45,7;135,7',20180:'prezua|12|200|mitham',20190:'pshimnof|104|200|mitham',20200:'patikot|160|200|mitham',20210:'patikot2|188|200|mitham',
 20220:'pnational|26|200|mitham',20230:'pshimur|210|200|mitham',20240:'pshikum|202|200|mitham',20260:'prakal|7|25|#135,6.25',20270:'psubway|7|25|#130,6.25',
 20280:'pparking|252|25|#0,9;90,9',20290:'pzika|61|25|#0,7;90,7',20295:'pzikab|12|25|#0,7;90,7',20300:'pzika1|61|25|#140,4',20305:'pzikab1|12|25|#140,4',
 20310:'pzika2|61|25|#140,1.8',20315:'pzikab2|12|25|#140,1.8',20316:'likb|242|70|kb',20317:'likb1|121|70|kb',20318:'likbunder|242|70|under',
 20320:'pbitul|14|25|#135,4',20330:'pnofi|104|25|#0,7',20340:'pdesign|104|25|#125,4',20350:'pspecial|7|25|#165,6',20355:'pspecialb|30|25|#150,4',
 20356:'pspecialc|140|25|#150,4',20357:'phanzacha|170|25|#45,4;135,4',20360:'psubmer|162|25|#45,3;135,3',20370:'philhul|254|25|#0,3;90,3',20380:'pacusti|7|25|#90,6.25',
 20390:'pgesher|147|25|#45,3;135,3',20400:'pminhara|252|25|#45,3;135,3',20410:'pmigbalot|242|200|zir',20440:'phashpaa|251|200|zir',20450:'pkodemet|251|100|zir',
 21010:'likb|242|70|kb',21012:'likbkay1|121|70|zir',21015:'likb1|121|70|kb',21020:'likbover|242|70|over',21025:'likbover1|121|70|over',
 21030:'likbunder|242|70|under',21035:'likbunder1|121|70|under',21040:'likbkay|242|70|zir',21050:'limerhav|7|100|mitham',21060:'lishiput|164|200|kb',
 21070:'liplan|170|200|zir',21080:'litayelet1|106|200|',21100:'licomfront|204|200|',21110:'lihazit|204|200|mitham',21120:'lidem|50|100|',
 21130:'lidem2|40|100|',21150:'linahal|150|200|',21160:'lihof|140|100|mitham',21170:'libeach|140|100|kb',21180:'lihofarea|140|100|over',
 21190:'lishever|7|100|',21195:'lizir|14|50|mitham',21200:'lzped|104|100|',21210:'lzbic|7|25|',21220:'lzrak|7|100|zir',
 21230:'lztaz|7|100|',21240:'lzspc|7|100|',21250:'liarcade|246|140|zir',21260:'liezer2|7|25|',21270:'liezer3|8|18|',
 21280:'liezer4|30|100|mitham',21285:'peshet|183|25|#0,3;90,3',21286:'peshet|183|25|#0,3;90,3',21290:'liezer1|4|100|',21291:'peshet|183|25|#0,3;90,3',
 21400:'limyim1|132|200|',21410:'limyim2|132|100|',21420:'limyim3|132|100|zir',21430:'libyuv1|36|200|',21440:'libyuv2|36|100|',
 21450:'linikuz|144|200|',21460:'linikuz2|144|100|',21470:'lielec|212|211|',21480:'lielec1|212|200|',21490:'lielec2|212|200|zir',
 21500:'lielec3|212|100|',21520:'lielec4|212|100|zir',21530:'lielec5|212|50|',21540:'lielec6|212|50|zir',21550:'litik|202|100|',
 21555:'litik2|202|100|zir',21560:'ligas|113|100|',21570:'lidelek|190|100|',22350:'phorsha3|22|25|#60,9.5;120,9.5',22400:'phorsha1|50|25|#60,9.5;120,9.5',
 23340:'phorsha2|40|25|#60,9.5;120,9.5',24050:'likbunder1|121|70|under',24090:'pspecialb|30|25|#150,4',24100:'ptama14a|183|25|',24101:'ptama14b|151|25|',
 24102:'pnahal|140|25|#45,2.5',24103:'phanzacha|170|25|#45,4;135,4',50071:'p3d1|32|100|',50072:'p3d2|117|100|',50073:'p3d3|12|100|',
 50074:'p3d4|243|100|',50075:'p3d5|196|100|',50076:'p3d6|30|100|',50081:'pmis|202|100|mitham',50185:'pecology|40|25|#45,9;135,9',
 55023:'pbrezua|36|25|#45,3',56054:'lihazitp|213|200|kb',56055:'phandasi|215|25|#45,4',56056:'pmitanim|75|25|#45,4;135,4',56057:'ptahana|241|25|#45,4;135,4',
 56058:'pmivned|57|25|#45,5;135,5'};
/* point entities: layer|block|colour. The blocks carry the official names with a simplified drawing */
const MAVAT_PT={22010:'spub|spublic|33',22020:'spub|spublic|33',22030:'spub|spublic|33',22040:'spub|spublic|33',22050:'spub|spublic|33',22060:'spub|embldg|50',
 22070:'spub|mitkan|212',22080:'symbols|pail|7',22099:'symbols|mitzpe|7',22100:'symbols|archaeology|170',22110:'symbols|andarta|8',22120:'symbols|mharisa|50',
 22140:'symbols|mshimur|10',22150:'symbols|takira|50',22160:'symbols|thaataka|40',22170:'symbols|tshimur|22',22180:'symbols|mehlaf|7',22190:'symbols|antena1|30',
 22200:'symbols|antena2|40',22210:'symbols|antena3|50',22220:'symbols|power|50',22230:'symbols|trans|202',22240:'symbols|matash|114',22250:'symbols|hatpala|130',
 22260:'symbols|agira|130',22270:'symbols|hahdara|41',22280:'symbols|mitgas|202',22290:'symbols|well|200',22300:'symbols|masoft|9',22310:'symbols|masofb|22',
 22360:'symbols|dlk|40',22370:'symbols|knisa|10',22381:'symbols|siteshimur|94',52045:'spub|spublic|33',56053:'spub|spublic|33'};
/* line types, in mm on paper */
const MAVAT_LT={mv_mitham:[3,-1.5],mv_zir:[1.2,-1.2],mv_kb:[5,-1,.6,-1],mv_over:[5,-1,.6,-1,.6,-1],mv_under:[4,-1,.6,-1,4,-1]};
