import * as T from 'three';
import {buildHendersonGallerySkin} from './henderson-gallery-skin';
import {buildHendersonGalleryRoof} from './henderson-gallery-roof';
import {buildHendersonGalleryDeck,hendersonGalleryDeckLayout} from './henderson-gallery-deck';
import {hendersonFrontGalleryPortal} from './henderson-open-front-gallery';

/** Access coordinates, behind the eastern pair of principal tower columns.
 * Terminals coincide with the retained civic bridge and outer stair balcony. */
export function hendersonOppositeGalleryLayout(){
 const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),points=[p(-36.5511598748,4.9,-28.7617746456)];
 const append=(c:T.Curve<T.Vector3>)=>points.push(...c.getSpacedPoints(Math.max(2,Math.ceil(c.getLength()/.35))).slice(1));
 const line=(q:T.Vector3)=>append(new T.LineCurve3(points.at(-1)!,q));
 const turn=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>append(new T.CubicBezierCurve3(points.at(-1)!,a,b,c));
 turn(p(-33.2,4.93,-27.7),p(-34.2,5,-20.4),p(-27,5,-20.4));line(p(15,5,-20.4));
 turn(p(26,5,-20.4),p(26.4,5.15,-28.8),p(28.2,5.20,-32.65));line(p(31.4030099528,5.246,-38.5622523164));
 const cut=points.length-22,main={points:points.slice(0,cut+1),width:4.2},link={points:points.slice(cut),width:4.2};
 return {points,width:4.2,main,link,deck:hendersonGalleryDeckLayout(main,link,undefined,hendersonFrontGalleryPortal)};
}

export function buildHendersonOppositeGallery(silver:T.Material,joint:T.Material,stone:T.Material,glass:T.Material,mirror:T.Material){
 const root=new T.Group(),layout=hendersonOppositeGalleryLayout();root.name='Henderson_second_frontage_recessed_silver_gallery';
 const deck=buildHendersonGalleryDeck(layout.deck,silver,joint,stone,glass);root.add(...[...deck.children]);
 const roof=buildHendersonGalleryRoof(layout.main,layout.link,silver,mirror,joint);root.add(...[...roof.children]);
 // The street face shows the photographed long openings and rounded solid
 // webs, with the principal building columns standing in front of it.
 const skin=buildHendersonGallerySkin(layout.points,layout.width,1,silver,joint,p=>layout.deck.portal(p),[-27,0,18]);root.add(...[...skin.children]);
 for(const mesh of root.children)mesh.name=mesh.name.replace('Henderson_','Henderson_opposite_');
 root.userData.principalColumnsInFront=true;root.userData.reference='User redline, continuous silver gallery behind principal piers';return root;
}
