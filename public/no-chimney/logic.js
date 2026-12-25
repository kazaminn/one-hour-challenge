"use strict";
// The rules and the words of the game. Nothing here touches the page, so tests/no-chimney.test.mjs can walk every route.
globalThis.NoChimney=(()=>{
const SUS_MAX=7,DAWN=330,TRAVEL=10,CARRY=3;

const ITEMS=[
  {id:"powder",icon:"✨",name:"魔法の粉",text:"一度だけ、あやしさを2減らす。"},
  {id:"card",icon:"📇",name:"サンタの名刺",text:"同業者に会ったとき、ちゃんと名乗れる。"},
  {id:"chimney",icon:"🧱",name:"折りたたみ式煙突",text:"煙突がないなら、持っていけばいい。"},
  {id:"phone",icon:"📱",name:"スマートフォン",text:"写真も会員登録も早くすむ。充電は残り4%。"},
  {id:"battery",icon:"🔋",name:"モバイルバッテリー",text:"スマートフォンを充電できる。ほかに使い道はない。"},
  {id:"vest",icon:"🦺",name:"配達員のベスト",text:"玄関先では、わりと配達の人に見える。"},
  {id:"glasses",icon:"👓",name:"老眼鏡",text:"小さい字の注意書きが読める。"},
  {id:"sweets",icon:"🍡",name:"菓子折り",text:"住人に会ってしまったとき、一度だけ渡せる。"},
];

const FOLD={id:"fold",needs:"chimney",t:"折りたたみ式煙突を設置する",
  r:["屋根に煙突を設置した。","煙突の下には屋根があった。","それはそうである。"],min:30,sus:1};

// needs: the item that makes the choice appear. note: small print that the reading glasses reveal.
const HOUSES=[
  {key:"mansion",name:"1軒目　オートロックのマンション",label:"大きなマンションの入口の前に立つサンタ",
   lead:"8階の804号室。入口には、数字のボタンと、動かないガラスのドア。",
   note:"本日、宅配ボックスは満杯です。管理人",
   choices:[
    {id:"name",t:"インターホンで「サンタです」と名乗る",r:"「間に合ってます」と言われて切れた。毎年来ているのに。",min:10,sus:1,vest:true},
    {id:"box",t:"宅配ボックスに入れる",r:"全部ふさがっていた。中身はどれも、親がネットで頼んだクリスマスプレゼントだった。",min:15,sus:0},
    {id:"follow",t:"帰ってきた住人のうしろについて入る",r:"入れた。エレベーターで「何階ですか」と聞かれ、「8階です、サンタです」と答えた。それきり誰も話さなかった。",min:15,sus:2,vest:true,ok:true,log:"住人のうしろについて入った"},
    {id:"sleigh",t:"そりで8階のベランダに乗りつける",r:"トナカイがベランダに入りきらない。洗濯物をよけながら、物干しざおのとなりに置いた。よけきれなかったぶんは、トナカイが着て帰った。",min:50,sus:0,ok:true,log:"8階のベランダに、そりで乗りつけた"},
    {id:"gift",needs:"sweets",t:"帰ってきた住人に、菓子折りを渡して事情を話す",r:"「お歳暮ですか」と聞かれた。12月なので否定しにくい。「そのようなものです」と答えたら、入れてもらえた。",min:20,sus:0,ok:true,log:"お歳暮の人として入った"}]},
  {key:"smart",name:"2軒目　スマートロックの家",label:"新しい四角い家の前に立つサンタ。ドアに電子錠が付いている",
   lead:"鍵穴がない。ドアの横で、小さなランプが赤く光っている。",
   note:"最初の番号「1225」は、かならず変えてお使いください。",
   choices:[
    {id:"talk",t:"ドアに「開けて」と話しかける",r:"「すみません、よくわかりません」。ていねいに断られた。",min:5,sus:1},
    {id:"code",t:"ためしに「1225」と押してみる",r:"開いた。開いてしまった。プレゼントに「番号は変えたほうがいいよ」とメモを付けた。",min:5,sus:1,ok:true,log:"暗証番号「1225」で開いた"},
    {id:"vent",t:"換気口から入る",r:"煙突より細い。おなかで止まり、30分かけて、入ったところから出てきた。",min:35,sus:1},
    {id:"member",t:"会員登録して、合鍵を発行してもらう",r:"生年月日の欄で、西暦270年が選べない。いちばん古い1900年にして進んだ。鍵は開いた。広告メールも届くようになった。",min:60,sus:0,ok:true,log:"会員登録をして、正式に入った"},
    FOLD]},
  {key:"okihai",name:"3軒目　貼り紙のある家",label:"ドアに「サンタさんへ　置き配でおねがいします」と貼り紙がある家",
   lead:"ドアに貼り紙がある。「サンタさんへ　置き配でおねがいします」。時代である。",
   note:"ほんとに置き配でいいです。",
   choices:[
    {id:"photo",t:"言われたとおり、置いて写真を撮る",r:"配達完了の写真に、自分のひげが大きく写り込んだ。撮り直した。3回撮り直した。",min:20,sus:0,ok:true,log:"置き配。写真は4枚目を採用"},
    {id:"worry",t:"やはり枕元に置きたいので、ドアの前で悩む",r:"20分悩んだ。貼り紙の下のほうに、小さい字で「ほんとに置き配でいいです」とあった。",min:20,sus:1},
    {id:"sign",t:"受け取りのサインをもらう",r:"夜中の{hour}時に玄関先で「サインお願いしまーす」と言った。となりの家の電気がついた。",min:10,sus:2,vest:true},
    FOLD]},
  {key:"camera",name:"4軒目　見守りカメラのある家",label:"暗いリビングにいるサンタと犬。棚の上にカメラがある",
   lead:"窓が開いていて、あっさり入れた。そして、犬と目が合った。棚の上のカメラとも目が合った。",
   note:"このカメラは、ソファの前の床が映りません。",
   choices:[
    {id:"cake",t:"犬にパンケーキを渡す",r:"犬は味方になった。カメラの向こうの家族には「夜中に知らない人が犬とパンケーキを食べている」と通知が行った。",min:10,sus:2,ok:true,log:"犬をパンケーキで味方につけた"},
    {id:"crawl",t:"カメラの死角を、ほふく前進する",r:"犬もとなりで、ほふく前進をはじめた。遊びだと思っている。腰は痛いが、届けた。",min:35,sus:0,ok:true,log:"犬と一緒に、ほふく前進した"},
    {id:"wave",t:"カメラに手を振る",r:"出張中のパパが、スマホの画面の向こうで手を振り返した。どちらも、やめるきっかけがなかった。",min:25,sus:0,ok:true,log:"出張中のパパと手を振りあった"},
    {id:"dog",t:"犬のふりをする",r:"犬が、すごく困った顔をした。",min:10,sus:1}]},
  {key:"dad",name:"5軒目　先客のいる家",label:"リビングで、本物のサンタと、サンタの服を着てめがねをかけたお父さんが向かいあっている",
   lead:"リビングに入ると、サンタがいた。めがねをかけて、青いスリッパをはいている。この家のお父さんである。",
   note:"総務部（お父さんの首から下がったままの社員証）",
   choices:[
    {id:"card",t:"「同業の方ですか」と声をかける",r:"名刺をもらった。お父さんの肩書きは「総務部」だった。いそがしい時期は、お互い同じだ。",min:15,sus:0,ok:true,log:"お父さんから名刺をもらった"},
    {id:"tree",t:"ツリーの飾りのふりをする",r:"40分立っていた。お父さんは「こんなの買ったかな」と言って、わしに電飾を巻いた。外れない。",min:45,sus:0,ok:true,log:"40分、ツリーの飾りになった"},
    {id:"real",t:"「本物です」と主張する",r:"「私もです」と返ってきた。いいお父さんだと思った。",min:10,sus:1},
    {id:"gift",needs:"sweets",t:"「つまらないものですが」と菓子折りを渡す",r:"「いえいえ、こちらこそ」と、お父さんもクッキーを出してきた。サンタが2人、夜中のリビングで15分おじぎをした。",min:15,sus:0,ok:true,log:"お父さんとおじぎをしあった"}]},
  {key:"lamp",name:"6軒目　光るインターホンの家",label:"インターホンの付いた家の前に立つサンタ。窓は暗い",
   lead:"耳のきこえない家族の家。インターホンを押すと、音のかわりに部屋のランプが光る。",
   note:"押すと、家じゅう光ります。",
   choices:[
    {id:"ring",t:"インターホンを押す",r:"家じゅうのランプがいっせいに光った。トナカイの赤い鼻より明るい。こっそり届ける作戦は終わった。",min:10,sus:2},
    {id:"stomp",t:"音がしても平気だと思って、どすどす歩く",r:"床の揺れで全員起きた。音より先に伝わった。",min:15,sus:2},
    {id:"sign",t:"窓ごしに、手話で「メリークリスマス」",r:"起きていた子どもが、手話で「早く寝ないと来ないと思ってた」と返してきた。窓が閉まっていても話せる。便利だ。「ないしょだよ」と約束した。",min:15,sus:0,ok:true,log:"窓ごしに手話で話した"}]},
  {key:"chimney",name:"7軒目　煙突のある家",label:"雪の積もった屋根に、れんがの煙突がある家",
   lead:"最後の1軒。あった。煙突が、ある。サンタはちょっと泣いた。",
   note:"薪ストーブ、朝まで使用中。",
   choices:[
    {id:"climb",t:"もちろん、煙突から入る",r:"下で薪ストーブが元気に燃えていた。おしりが熱い。あわてて出た。",min:30,sus:1},
    {id:"wait",t:"火が消えるまで、屋根の上で待つ",r:"いい夜だった。星も見えた。1時間待っても、火は消えなかった。",min:60,sus:0},
    {id:"door",t:"いちおう、玄関のドアを引いてみる",r:"開いた。「サンタさんへ　げんかん あいてるよ」と貼り紙があって、クッキーとビールが置いてあった。ビールには「かえってから のんでね」と付せんが付いている。そりがあるので、持って帰る。",min:10,sus:0,ok:true,log:"玄関から入った。クッキーとビールがあった"},
    {...FOLD,r:["煙突のとなりに、煙突を設置した。","煙突の下には屋根があった。","使える煙突は、増えていない。"]}]},
];

const ENDINGS={
  uma:"未確認飛行トナカイ",
  live:"サンタ、配信中",
  ambulance:"運ばれる側になった",
  rescue:"サンタ、無事救出",
  police:"ご職業は？",dawn:"夜が明けた",phantom:"幻のサンタ",veteran:"ベテラン配達員",rumor:"近所でうわさのサンタ",
};
const FEATS={
  fold:{name:"施工完了",text:"煙突を設置した。中には入れない。"},
  member:{name:"会員さま",text:"1900年生まれとして登録された。"},
  office:{name:"総務部の人",text:"お巡りさんに、お父さんの名刺を出した。"},
  wired:{name:"光るサンタ",text:"電飾を巻かれたまま、7軒回りきった。"},
  parade:{name:"にぎやかな帰り道",text:"犬と、洗濯物を着たトナカイを連れて帰った。"},
  beer:{name:"仕事のあとの一杯",text:"そりを車庫に入れてから、ビールを開けた。"},
  battery:{name:"満タンのまま",text:"充電するものがないのに、バッテリーを運んだ。"},
};

const newGame=(items=[])=>({stop:0,minutes:0,sus:0,records:[],tried:[],used:[],flags:{},items:[...items]});
const has=(s,id)=>s.items.includes(id);
const canUse=(s,id)=>has(s,id)&&!s.used.includes(id);
const choices=s=>HOUSES[s.stop].choices.filter(c=>!s.tried.includes(c.id)&&(!c.needs||canUse(s,c.needs)));

// What the bag and earlier houses change about a choice, with a line that says so.
const adjusted=(s,c)=>{
  const key=`${HOUSES[s.stop].key}.${c.id}`,lines=[c.r].flat();
  let{min,sus}=c;
  if(key==="smart.member"&&has(s,"phone")){
    if(has(s,"battery")){min=15;lines.push("スマートフォンは、充電しながら使った。早い。")}
    else{min=45;lines.push("スマートフォンは、最後の確認画面で電池が切れた。続きはドアの小さい画面で打った。")}
  }
  if(key==="okihai.photo"&&has(s,"phone"))min=10;
  if(key==="camera.crawl"&&has(s,"glasses")){min=20;lines.push("注意書きのとおり、ソファの前は映らなかった。")}
  if(key==="dad.card"&&has(s,"card"))lines.push("わしも名刺を渡した。お父さんは裏まで読んで「北極からですか。交通費、出ますか」と聞いた。出ない。");
  if(sus&&c.vest&&has(s,"vest")){sus--;lines.push("ベストのおかげで、少し配達の人に見えた。")}
  if(sus&&HOUSES[s.stop].key==="lamp"&&s.flags.dog&&!s.flags.walked){sus--;lines.push("犬がいたので、散歩中の人に見えた。")}
  const walked=lines.at(-1).startsWith("犬がいたので");
  // The card trade calms things down: he now has a business contact.
  if(key==="dad.card"&&has(s,"card")&&s.sus>0)sus=-1;
  return{min,sus,lines:lines.map(l=>l.replace("{hour}",Math.floor((s.minutes+min)/60))),walked};
};

const needsRescue=(s,key)=>key==="chimney.climb"&&s.sus>=3&&
  (s.flags.vent||s.flags.wired||s.tried.includes("wait"));

const choose=(s,id)=>{
  const house=HOUSES[s.stop],c=choices(s).find(x=>x.id===id);
  if(!c)throw new Error(`${house.key} has no choice ${id} now`);
  const{min,sus,lines,walked}=adjusted(s,c),flags={...s.flags},key=`${house.key}.${id}`;
  if(key==="mansion.sleigh")flags.laundry=true;
  if(key==="smart.vent")flags.vent=true;
  if(key==="smart.member")flags.member=true;
  if(key==="camera.wave")flags.waved=true;
  if(key==="camera.crawl")flags.soreBack=true;
  if(key==="camera.cake")flags.dog=true;
  if(key==="dad.card"){flags.card=true;if(has(s,"card"))flags.own=true}
  if(key==="dad.tree")flags.wired=true;
  if(key==="lamp.sign")flags.promise=true;
  if(id==="fold")flags.fold=house.key;
  if(walked)flags.walked=true;
  const state={...s,flags,minutes:s.minutes+min,sus:Math.max(0,s.sus+sus),tried:[...s.tried,id],
    used:c.needs?[...s.used,c.needs]:s.used,
    records:c.ok?[...s.records,{house:house.name.split("　")[1],how:c.log}]:s.records};
  // The last delivery counts even if the sky turns light while he is at the door.
  const home=Boolean(c.ok)&&s.stop===HOUSES.length-1;
  const onDuty=state.sus<SUS_MAX&&state.minutes<DAWN;
  if(onDuty&&key==="lamp.ring"&&flags.laundry&&state.sus>=4){
    lines.push("光に驚いたトナカイが、洗濯物を着たまま脱走した。","町内放送が流れた。「白いシャツを着た何かが、上空を通過しました」");
    return{state,key,min,sus,lines,ok:false,over:"uma"};
  }
  if(onDuty&&key==="lamp.stomp"&&flags.soreBack&&state.minutes>=180){
    lines.push("４軒目でほふく前進したときから、腰が痛かった。","最後の一歩で、立てなくなった。家の人が救急車を呼んでくれた。");
    return{state,key,min,sus,lines,ok:false,over:"ambulance"};
  }
  if(needsRescue(state,key)){
    lines[0]="腰のところで止まった。下から「おーい」と声がする。";
    lines.push("「引っぱりますよ。せーの！」の「の」で、空が見えた。");
    return{state,key,min,sus,lines,ok:false,over:"rescue"};
  }
  const over=home?"home":state.sus>=SUS_MAX?"police":state.minutes>=DAWN?"dawn":undefined;
  return{state,key,min,sus,lines,ok:Boolean(c.ok),over};
};
const travel=s=>{
  const state={...s,stop:s.stop+1,minutes:s.minutes+TRAVEL,tried:[]};
  return{state,over:state.minutes>=DAWN?"dawn":undefined};
};
const canPowder=s=>canUse(s,"powder")&&s.sus>0;
const powder=s=>canPowder(s)?{...s,sus:Math.max(0,s.sus-2),used:[...s.used,"powder"]}:s;

const lead=s=>{
  const h=HOUSES[s.stop],{flags}=s,lines=[h.lead];
  if(has(s,"glasses"))lines.push(`老眼鏡で見ると、小さい字がある。「${h.note}」`);
  if(h.key==="dad"&&flags.member)lines.push("スマホが震えた。「サンタさま　会員さま限定！玄関ドア年末大感謝祭」。退会のしかたが分からない。");
  if(h.key==="lamp"&&flags.wired)lines.push("電飾は、まだ巻かれたままである。");
  if(h.key==="chimney"&&flags.wired)lines.push("電飾が光っているので、屋根の上でも足もとが明るい。");
  if(h.key==="chimney"&&has(s,"battery")&&!has(s,"phone"))lines.push("モバイルバッテリーは満タンである。スマートフォンを持ってこなかったからだ。");
  return lines;
};

const FOLD_AT={smart:"2軒目の家の屋根",okihai:"3軒目の家の屋根",chimney:"煙突のとなり"};
const deliveryEnding=({sus,flags})=>{
  if(sus===0)return "phantom";
  if(sus>=2&&flags.waved&&flags.wired)return "live";
  if(sus>=4||(sus>=2&&flags.dog&&flags.laundry))return "rumor";
  return "veteran";
};
const ending=(s,over)=>{
  const{flags}=s,id=over==="home"?deliveryEnding(s):over,lines=[];
  if(id==="uma")lines.push("未確認生物の目撃情報が相次ぎ、ついに自衛隊が出動した。","ヘリの照明が、雪の上を走る一頭をとらえた。最初に身元が判明したのは、白いシャツだった。","「うちのです。８階です」","トナカイはにんじん１本で戻ってきた。今夜の配達は中止になった。");
  if(id==="live")lines.push("７軒目を出たところで、ライブ配信中のインフルエンサーに声をかけられた。「光ってる方、手を振ってくださーい！」","４軒目のカメラで覚えた癖で、つい振り返した。","最初のコメントは「さっきうちにも来ました」。出張中のパパだった。");
  if(id==="ambulance")lines.push("救急隊員「どちらまで？」","「あと２軒です」「病院に行きます」","今夜の配達はここで中止。救急車の扉が閉まる直前、トナカイが律儀に見送りのおじぎをした。");
  if(id==="rescue"){
    lines.push(flags.vent?"「狭いところに挟まるのは初めてですか」「今夜は、２度目です」":flags.wired?"「電飾が目印になりました」と消防隊員にほめられた。":"「１時間も屋根にいたでしょう。下からずっと見えてましたよ」");
    lines.push("消防隊に救助され、今夜の配達はここで中止。毛布にくるまっていると、玄関から子どもが出てきた。「サンタさん、うち、開いてるよ」");
  }
  if(id==="police")lines.push(flags.card
    ?`お巡りさんに職業を聞かれた。身分証のかわりに名刺を出したら、さっきのお父さんの名刺だった。${has(s,"card")?"自分のは、お父さんに渡したのが最後の1枚だった。":""}「総務部の方ですか」「はい」。残りの家は、お巡りさんが自転車で一緒に回ってくれた。`
    :"お巡りさんに職業を聞かれて「サンタです」と答えた。「今夜はみなさん、そう言います」と言われた。残りの家は、お巡りさんが自転車で一緒に回ってくれた。");
  if(id==="dawn")lines.push("新聞配達の人に「お疲れさまです」と言われた。残りの家には不在票を入れた。再配達は、来年の12月24日です。");
  if(id==="phantom")lines.push("誰にもあやしまれずに、7軒ぜんぶ回った。朝、子どもが言う。「うち、煙突ないのに。どうやって？」。それは企業秘密である。");
  if(id==="veteran")lines.push("7軒ぜんぶ、無事に届けた。煙突がなくても、なんとかなる。来年は宅配ボックスを、11月のうちに予約しておこうと思う。");
  if(id==="rumor"&&flags.dog&&flags.laundry)lines.push("７軒ぜんぶ届けた。町内で「洗濯物を着たトナカイと犬を連れた人」のうわさが広まった。赤い服のことは、誰も覚えていなかった。");
  else if(id==="rumor")lines.push("7軒ぜんぶ届けた。翌朝、町内会の掲示板に「赤い服の人物について」という紙が貼られた。来年の貼り紙が、少しだけ増えた。「サンタさんへ　夜はおしずかに」。");
  if(flags.promise)lines.push("翌朝、6軒目の子どもから動画が届いた。手話で「だれにも言ってないよ」。");
  if(flags.dog)lines.push("犬は、朝になる前に家まで送った。");
  if(flags.wired)lines.push("電飾は、家に帰ってから外した。");
  if(flags.fold)lines.push(`${FOLD_AT[flags.fold]}には、いまも煙突が1本立っている。`);
  const feats=[];
  if(flags.fold)feats.push("fold");
  if(flags.member)feats.push("member");
  if(id==="police"&&flags.card)feats.push("office");
  if(over==="home"&&flags.wired)feats.push("wired");
  if(over==="home"&&flags.dog&&flags.laundry)feats.push("parade");
  if(has(s,"battery")&&!has(s,"phone")&&s.stop===HOUSES.length-1)feats.push("battery");
  return{id,title:ENDINGS[id],lines,feats};
};

// The beer from the last house. He drives a sleigh, so it waits until he is home.
const beer=s=>{
  const lines=["そりを車庫に入れて、トナカイに毛布をかけて、手を洗った。プシュッ。","夜じゅう外を運んだので、よく冷えていた。"];
  if(s.minutes>=DAWN)lines.push("もう朝だが、サンタにとっては夜である。");
  if(s.flags.card)lines.push("5軒目のお父さんも、今ごろ飲んでいる気がする。総務部、おつかれさま。");
  lines.push("トナカイは、にんじんジュースで付き合ってくれた。乾杯のとき、目は合わなかった。");
  return lines;
};

return{beer,SUS_MAX,DAWN,TRAVEL,CARRY,ITEMS,HOUSES,ENDINGS,FEATS,newGame,has,canUse,choices,choose,travel,canPowder,powder,lead,ending};
})();
